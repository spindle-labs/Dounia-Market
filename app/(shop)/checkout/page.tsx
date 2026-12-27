'use client'

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Tag,
  Truck,
} from '@/components/icons'
import { toast } from 'sonner'
import {
  V2ApiError,
  createIdempotencyKey,
  v2Addresses,
  v2Checkout,
  v2PaymentMethods,
} from '@/lib/v2/client'
import { formatMinor } from '@/lib/v2/money'
import type {
  CheckoutPreview,
  DeliveryAddress,
  DirectItem,
  FulfillmentMode,
  PaymentMethodInfo,
} from '@/lib/v2/types'
import { useAuth } from '@/stores/auth'
import { useCart } from '@/stores/cart'
import {
  COUNTRY_OPTIONS,
  PAYMENT_PROVIDER_LABELS,
  formatDeliveryFee,
  getFulfillmentLabel,
} from '@/components/shop/v2-labels'
import { Badge } from '@/components/ui/badge'
import { RefusedLines } from '@/components/shop/refused-lines'
import { Button } from '@/components/ui/button'
import { CityField } from '@/components/ui/city-field'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select as RadixSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

const FULFILLMENT_OPTIONS: Array<{ value: FulfillmentMode; label: string; desc: string }> = [
  {
    value: 'local_delivery',
    label: 'Livraison locale',
    desc: "Remise en main propre à l'adresse indiquée.",
  },
  {
    value: 'pickup',
    label: 'Retrait sur place',
    desc: 'Vous récupérez votre article auprès du vendeur.',
  },
  {
    value: 'shipping',
    label: 'Expédition',
    desc: 'Envoi vers une autre ville ou un autre pays.',
  },
]

function paymentMethodMeta(method: PaymentMethodInfo) {
  if (method.code === 'cod' || method.type === 'cash_on_delivery') {
    return {
      icon: Banknote,
      desc: "Vous payez en espèces à la remise, après avoir vérifié l'article.",
    }
  }
  if (method.code === 'sandbox') {
    return { icon: CreditCard, desc: 'Réservé aux essais : aucun argent n\'est prélevé.' }
  }
  if (method.code === 'kadryza' || method.code === 'mobile_money') {
    return {
      icon: Smartphone,
      desc: 'Vous payez tout de suite depuis votre téléphone.',
    }
  }
  if (method.code === 'paystack' || method.type === 'card' || method.type === 'gateway') {
    return {
      icon: CreditCard,
      desc: 'Paiement sécurisé en ligne par carte ou Mobile Money.',
    }
  }
  return {
    icon: Building2,
    desc: "Vous envoyez l'argent vous-même sous 48 heures, puis notre équipe vérifie sa réception.",
  }
}

/** "Acheter maintenant" sends one article in the address of the page. Without it, the cart is ordered. */
function readDirectItem(article: string | null, option: string | null, quantity: string | null): DirectItem | undefined {
  if (!article) return undefined
  const qty = Math.trunc(Number(quantity))
  return { listing_id: article, variant_id: option ?? undefined, qty: qty >= 1 ? qty : 1 }
}

/**
 * Ordering empties the cart, but leaves an article bought alone as it was. So its purchase has a name in the
 * address of the page: reloading, or coming back from the payment, can never order it twice.
 */
function namePurchase(): string {
  const name = createIdempotencyKey()
  const params = new URLSearchParams(window.location.search)
  params.set('achat', name)
  window.history.replaceState(null, '', `${window.location.pathname}?${params}`)
  return name
}

const orderedKey = (purchase: string) => `dounia_achat:${purchase}`

/** The order this purchase became, when it was placed in this tab. */
function orderOf(purchase: string | null): string | null {
  if (!purchase) return null
  try {
    return sessionStorage.getItem(orderedKey(purchase))
  } catch {
    return null // Storage is blocked: the server still knows the purchase.
  }
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<CheckoutSkeleton />}>
      <Checkout />
    </Suspense>
  )
}

function CheckoutSkeleton() {
  return (
    <div className="container-page py-10 md:py-14">
      <Skeleton className="h-10 w-64" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </div>
  )
}

function Checkout() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const article = searchParams.get('article')
  const option = searchParams.get('option')
  const quantity = searchParams.get('quantite')
  const item = useMemo(() => readDirectItem(article, option, quantity), [article, option, quantity])
  const purchase = searchParams.get('achat')
  const user = useAuth((s) => s.user)
  const authStatus = useAuth((s) => s.status)
  const cartItems = useCart((s) => s.items)
  const refreshCart = useCart((s) => s.refresh)

  const [addresses, setAddresses] = useState<DeliveryAddress[]>([])
  const [selectedAddressId, setSelectedAddressId] = useState<string>('')
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodInfo[]>([])
  const [preview, setPreview] = useState<CheckoutPreview | null>(null)
  const [loading, setLoading] = useState(true)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [repricing, setRepricing] = useState(false)
  const previewRequestRef = useRef(0)

  const [fulfillmentMode, setFulfillmentMode] = useState<FulfillmentMode | ''>('')
  const [chosenProvider, setChosenProvider] = useState('')
  const [customerEmail, setCustomerEmail] = useState<string | null>(null)
  const [customerPhone, setCustomerPhone] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const emailValue = customerEmail ?? user?.email ?? ''
  const phoneValue = customerPhone ?? user?.phone ?? ''

  const currency = preview?.currency
  const usableMethods = paymentMethods.filter(
    (m) => !m.currencies?.length || (currency !== undefined && m.currencies.includes(currency)),
  )
  const provider = (usableMethods.find((m) => m.code === chosenProvider) ?? usableMethods[0])?.code ?? ''

  const optionFor = (mode: FulfillmentMode | '') =>
    preview?.fulfillment_options?.find((o) => o.mode === mode)
  const deliverable = optionFor(fulfillmentMode)?.available ?? false
  const addressCity = addresses.find((a) => a.id === selectedAddressId)?.city

  // One key for the cart, until it is ordered. An article bought alone uses the name in the address.
  const idempotencyKeyRef = useRef<string>(createIdempotencyKey())
  // Its id, or an empty text when only the server knows it.
  const [ordered, setOrdered] = useState(() => (item ? orderOf(purchase) : null))

  // Going back from the payment page can show this one as it was left, ready to take other choices for an order already placed.
  useEffect(() => {
    if (!item) return
    const back = (e: PageTransitionEvent) => {
      if (e.persisted) setOrdered(orderOf(new URLSearchParams(window.location.search).get('achat')))
    }
    window.addEventListener('pageshow', back)
    return () => window.removeEventListener('pageshow', back)
  }, [item])

  // Quick add address dialog
  const [addrOpen, setAddrOpen] = useState(false)
  const [addrLabel, setAddrLabel] = useState('Maison')
  const [addrRecipient, setAddrRecipient] = useState('')
  const [addrPhone, setAddrPhone] = useState('')
  const [addrLine, setAddrLine] = useState('')
  const [addrDistrict, setAddrDistrict] = useState('')
  const [addrCity, setAddrCity] = useState("N'Djamena")
  const [addrCountry, setAddrCountry] = useState('TD')
  const [addrNotes, setAddrNotes] = useState('')
  const [addrSaving, setAddrSaving] = useState(false)

  useEffect(() => {
    if (authStatus !== 'authenticated' || ordered !== null) return
    let active = true
    Promise.all([v2Addresses.list(), v2PaymentMethods.list()])
      .then(async ([addrRes, pmRes]) => {
        const list = addrRes.addresses ?? []
        const addressId = (list.find((a) => a.is_default) ?? list[0])?.id ?? ''
        const itemsOnly = await v2Checkout.preview(item, undefined, addressId)
        const firstMode = FULFILLMENT_OPTIONS.find((opt) =>
          itemsOnly.fulfillment_options?.some((o) => o.mode === opt.value && o.available),
        )?.value
        const prevRes = firstMode ? await v2Checkout.preview(item, firstMode, addressId) : itemsOnly
        if (!active) return
        setFulfillmentMode(firstMode ?? '')
        setAddresses(list)
        setSelectedAddressId(addressId)
        setPaymentMethods(pmRes.methods ?? [])
        setPreview(prevRes)
        setPreviewError(null)
      })
      .catch((err) => {
        if (!active) return
        setPreviewError(
          err instanceof Error ? err.message : 'Impossible de préparer votre commande.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [authStatus, item, ordered])

  /** Prices the order again. A method that cannot reach the address stays selected, without a delivery price. */
  async function reprice(mode: FulfillmentMode | '', addressId = selectedAddressId) {
    const request = ++previewRequestRef.current
    setRepricing(true)
    try {
      let next = await v2Checkout.preview(item, undefined, addressId)
      if (mode && next.fulfillment_options?.some((o) => o.mode === mode && o.available)) {
        next = await v2Checkout.preview(item, mode, addressId)
      }
      if (request !== previewRequestRef.current) return
      setPreview(next)
      setFulfillmentMode(mode)
      setSelectedAddressId(addressId)
    } catch (err) {
      if (request !== previewRequestRef.current) return
      toast.error(err instanceof Error ? err.message : 'Impossible de calculer le total.')
    } finally {
      if (request === previewRequestRef.current) setRepricing(false)
    }
  }

  async function handleCreateAddress(e: React.FormEvent) {
    e.preventDefault()
    if (!addrRecipient.trim() || !addrPhone.trim() || !addrLine.trim() || !addrCity.trim()) {
      toast.error('Completez les champs obligatoires.')
      return
    }
    setAddrSaving(true)
    try {
      const created = await v2Addresses.create({
        label: addrLabel.trim() || 'Adresse',
        recipient_name: addrRecipient.trim(),
        phone: addrPhone.trim(),
        address_line: addrLine.trim(),
        district: addrDistrict.trim() || undefined,
        city: addrCity.trim(),
        country_code: addrCountry,
        notes: addrNotes.trim() || undefined,
        is_default: addresses.length === 0,
      })
      setAddresses((prev) => [...prev, created])
      setAddrOpen(false)
      setAddrRecipient('')
      setAddrPhone('')
      setAddrLine('')
      setAddrDistrict('')
      setAddrNotes('')
      toast.success('Adresse ajoutée')
      await reprice(fulfillmentMode, created.id)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ajout de l'adresse impossible.")
    } finally {
      setAddrSaving(false)
    }
  }

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault()
    if (!preview || (preview.suborders?.length ?? 0) === 0) {
      toast.error('Aucun article à commander.')
      return
    }
    if (!fulfillmentMode || !deliverable || !provider || repricing) return
    if (fulfillmentMode !== 'pickup' && !selectedAddressId) {
      toast.error('Sélectionnez ou ajoutez une adresse de livraison.')
      return
    }

    setSubmitting(true)
    const name = item ? (purchase ?? namePurchase()) : null
    try {
      const result = await v2Checkout.createOrder(
        {
          item,
          delivery_address_id:
            fulfillmentMode !== 'pickup' && selectedAddressId ? selectedAddressId : undefined,
          fulfillment_mode: fulfillmentMode,
          provider,
          customer_email: emailValue.trim() || undefined,
          customer_phone: phoneValue.trim() || undefined,
          expected_total_minor: preview.total_minor,
        },
        // With the buyer: a link to this page sent to somebody else is another purchase.
        name ? `${name}.${user?.id ?? ''}` : idempotencyKeyRef.current,
      )

      // Store one-time 6-digit handoff PINs in sessionStorage only (never in URL).
      if (result.handoff_pins && result.handoff_pins.length > 0) {
        try {
          sessionStorage.setItem(
            `dounia_handoff_pins:${result.order.id}`,
            JSON.stringify(result.handoff_pins),
          )
        } catch {
          // Ignore storage quota errors cleanly.
        }
      }

      if (name) {
        try {
          sessionStorage.setItem(orderedKey(name), result.order.id)
        } catch {
          // Only the shortcut to the order is lost.
        }
      } else {
        idempotencyKeyRef.current = createIdempotencyKey()
        await refreshCart()
      }

      if (result.checkout_url) {
        window.location.assign(result.checkout_url)
        return
      }

      toast.success('Commande enregistrée !')
      router.push(
        `/checkout/confirmation?orderId=${encodeURIComponent(result.order.id)}&ref=${encodeURIComponent(result.order.reference)}`,
      )
    } catch (err) {
      const refusal = err instanceof V2ApiError ? (err.problem.detail ?? '') : ''
      if (/order was already placed/.test(refusal)) {
        setOrdered('')
        if (!item) await refreshCart()
      } else if (err instanceof V2ApiError && err.status === 409) {
        toast.error(err.message)
        await reprice(fulfillmentMode)
      } else {
        // The server closed that order: its name would only give the same refusal again.
        if (/payment initiation failed/.test(refusal)) {
          if (item) namePurchase()
          else idempotencyKeyRef.current = createIdempotencyKey()
        }
        toast.error(err instanceof Error ? err.message : "La commande n'a pas pu être créée.")
      }
    } finally {
      setSubmitting(false)
    }
  }

  if ((loading && ordered === null) || authStatus === 'idle' || authStatus === 'loading') {
    return <CheckoutSkeleton />
  }

  if (ordered !== null) {
    return (
      <div className="container-page py-10 md:py-14">
        <h1 className="font-display text-3xl font-bold tracking-tight md:text-4xl">Cette commande est déjà passée</h1>
        <p className="mt-3 max-w-xl text-muted-foreground">
          Elle est dans vos commandes. Vous pouvez la suivre, la payer si ce n&apos;est pas encore fait, ou l&apos;annuler.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button asChild>
            <Link href={ordered ? `/compte/commandes/${encodeURIComponent(ordered)}` : '/compte/commandes'}>
              {ordered ? 'Voir ma commande' : 'Voir mes commandes'}
            </Link>
          </Button>
          {item && (
            <Button
              variant="outline"
              onClick={() => {
                namePurchase()
                window.location.reload()
              }}
            >
              Commander à nouveau
            </Button>
          )}
        </div>
      </div>
    )
  }

  if (previewError || !preview || (preview.suborders?.length ?? 0) === 0 || (!item && cartItems.length === 0)) {
    return (
      <div className="container-page py-10 md:py-14">
        <h1 className="font-display text-3xl font-bold tracking-tight md:text-4xl">Commande</h1>
        {!item && <RefusedLines className="mt-6" />}
        <div className="mt-8 flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-20 text-center shadow-soft">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary/60 text-muted-foreground">
            <ShoppingBag className="h-7 w-7" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <h2 className="mt-5 font-display text-xl font-bold tracking-tight">
            {previewError ? 'Commande impossible' : 'Aucun article à commander'}
          </h2>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            {previewError || 'Ajoutez des articles à votre panier avant de commander.'}
          </p>
          {previewError ? (
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {item && (
                <Button asChild variant="outline">
                  <Link href={`/produit/${encodeURIComponent(item.listing_id)}`}>Revenir à l&apos;article</Link>
                </Button>
              )}
              <Button onClick={() => location.reload()}>Réessayer</Button>
            </div>
          ) : (
            <Button asChild className="mt-6">
              <Link href="/catalogue">Explorer le catalogue</Link>
            </Button>
          )}
        </div>
      </div>
    )
  }

  const cash = provider === 'cod'
  const pickup = fulfillmentMode === 'pickup'

  return (
    <div className="container-page py-8 md:py-12">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold tracking-tight md:text-4xl">
          Finaliser votre commande
        </h1>
        <p className="mt-2 text-muted-foreground">
          {cash
            ? "Vous payez à la remise, une fois l'article vérifié."
            : "Votre argent reste bloqué jusqu'à la remise de l'article."}
        </p>
        {!item && <RefusedLines className="mt-5" />}
      </div>

      <form onSubmit={handlePlaceOrder} className="grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          {/* Fulfillment Mode */}
          <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <div className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-primary" strokeWidth={1.75} aria-hidden="true" />
              <h2 className="font-display text-lg font-bold tracking-tight">Mode de remise</h2>
            </div>

            <RadioGroup
              value={fulfillmentMode}
              onValueChange={(v) => reprice(v as FulfillmentMode)}
              className="mt-4 grid gap-3 sm:grid-cols-3"
            >
              {FULFILLMENT_OPTIONS.map((opt) => {
                const selected = fulfillmentMode === opt.value
                const option = optionFor(opt.value)
                const available = option?.available ?? false
                const otherCity = option?.unavailable === 'other_city'
                const selectable = available || otherCity
                return (
                  <label
                    key={opt.value}
                    className={cn(
                      'flex flex-col gap-1.5 rounded-xl border p-4 transition-colors',
                      !selectable
                        ? 'cursor-not-allowed border-border bg-secondary/30 text-muted-foreground'
                        : selected
                          ? 'cursor-pointer border-primary bg-primary/5 ring-1 ring-primary'
                          : 'cursor-pointer border-border hover:border-foreground/30',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{opt.label}</span>
                      <RadioGroupItem value={opt.value} disabled={!selectable} />
                    </div>
                    <span className="text-xs text-muted-foreground">{opt.desc}</span>
                    <span
                      className={cn(
                        'mt-auto pt-1 text-xs font-semibold tabular-nums',
                        available ? 'text-foreground' : 'text-muted-foreground',
                      )}
                    >
                      {available && option
                        ? formatDeliveryFee(option.shipping_minor, preview.currency)
                        : otherCity
                          ? `Pas à ${addressCity}`
                          : item ? 'Non proposé' : 'Non proposé pour ce panier'}
                    </span>
                  </label>
                )
              })}
            </RadioGroup>
            {!fulfillmentMode && (
              <p className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">
                {item
                  ? 'Aucun mode de remise ne convient à cette adresse. Choisissez-en une autre.'
                  : 'Vos vendeurs ne proposent aucun mode de remise en commun. Retirez des articles du panier et commandez en plusieurs fois.'}
              </p>
            )}
          </section>

          {/* Delivery Address */}
          <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-primary" strokeWidth={1.75} aria-hidden="true" />
                <h2 className="font-display text-lg font-bold tracking-tight">
                  {pickup ? 'Vos coordonnées' : 'Adresse de livraison'}
                </h2>
              </div>
              {!pickup && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setAddrOpen(true)}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Nouvelle adresse
                </Button>
              )}
            </div>

            {fulfillmentMode && !deliverable && (
              <p className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">
                La livraison locale se limite à la ville du vendeur, et votre adresse est à {addressCity}.
                Choisissez une autre adresse ou un autre mode de remise.
              </p>
            )}
            {pickup ? (
              <p className="mt-2 text-sm text-muted-foreground">
                Convenez du lieu et de l'heure avec le vendeur par la messagerie.
              </p>
            ) : addresses.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
                Aucune adresse enregistrée. Ajoutez-en une pour continuer.
              </div>
            ) : (
              <RadioGroup
                value={selectedAddressId}
                onValueChange={(id) => reprice(fulfillmentMode, id)}
                className="mt-4 space-y-3"
              >
                {addresses.map((addr) => {
                  const selected = selectedAddressId === addr.id
                  return (
                    <label
                      key={addr.id}
                      className={cn(
                        'flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors',
                        selected
                          ? 'border-primary bg-primary/5 ring-1 ring-primary'
                          : 'border-border hover:border-foreground/30',
                      )}
                    >
                      <RadioGroupItem value={addr.id} className="mt-1" />
                      <div className="min-w-0 flex-1 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{addr.label}</span>
                          {addr.is_default && (
                            <Badge variant="secondary" className="text-[10px]">
                              Par défaut
                            </Badge>
                          )}
                        </div>
                        <p className="mt-0.5 text-muted-foreground">
                          {addr.recipient_name} - {addr.phone}
                        </p>
                        <p className="text-muted-foreground">
                          {[addr.address_line, addr.district, addr.city, addr.country_code]
                            .filter(Boolean)
                            .join(', ')}
                        </p>
                      </div>
                    </label>
                  )
                })}
              </RadioGroup>
            )}

            <div className="mt-5 grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="checkout-email">E-mail de confirmation</Label>
                <Input
                  id="checkout-email"
                  type="email"
                  value={emailValue}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="vous@exemple.com"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="checkout-phone">Téléphone de contact</Label>
                <Input
                  id="checkout-phone"
                  type="tel"
                  value={phoneValue}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+235 66 00 00 00"
                />
              </div>
            </div>
          </section>

          {/* Payment Method */}
          <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <div className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-primary" strokeWidth={1.75} aria-hidden="true" />
              <h2 className="font-display text-lg font-bold tracking-tight">Mode de paiement</h2>
            </div>

            {usableMethods.length === 0 && (
              <p className="mt-4 text-sm text-muted-foreground">
                Aucun mode de paiement n'est disponible pour cette commande. Écrivez-nous à
                support@douniamarket.com.
              </p>
            )}
            <RadioGroup
              value={provider}
              onValueChange={setChosenProvider}
              className="mt-4 space-y-3"
            >
              {usableMethods.map((method) => {
                const { icon: Icon, desc } = paymentMethodMeta(method)
                const selected = provider === method.code
                return (
                  <label
                    key={method.code}
                    className={cn(
                      'flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors',
                      selected
                        ? 'border-accent bg-accent/5 ring-1 ring-accent'
                        : 'border-border hover:border-foreground/30',
                    )}
                  >
                    <RadioGroupItem value={method.code} className="mt-1" />
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-foreground">
                        {PAYMENT_PROVIDER_LABELS[method.code] ?? method.label}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{desc}</p>
                    </div>
                  </label>
                )
              })}
            </RadioGroup>
          </section>
        </div>

        {/* Canonical server checkout preview */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-lg font-bold tracking-tight">Récapitulatif</h2>
              <Link
                href={item ? `/produit/${encodeURIComponent(item.listing_id)}` : '/panier'}
                className="text-[13px] font-medium text-foreground underline decoration-foreground/25 underline-offset-4 hover:text-accent"
              >
                Modifier
              </Link>
            </div>

            <div className="mt-4 space-y-4">
              {(preview.suborders ?? []).map((sub, idx) => (
                <div
                  key={`${sub.seller_id}-${idx}`}
                  className="rounded-xl border border-border bg-secondary/25 p-3.5 text-sm"
                >
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <Package className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    Colis {idx + 1}{fulfillmentMode ? ` - ${getFulfillmentLabel(fulfillmentMode)}` : ''}
                  </p>
                  <ul className="space-y-2">
                    {(sub.items ?? []).map((it, line) => (
                      <li key={line} className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 font-medium">{it.title}</p>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {it.qty} x {formatMinor(it.unit_price_minor, sub.currency)}
                          </p>
                          {it.offer_applied && (
                            <Badge
                              variant="outline"
                              className="mt-0.5 border-accent/25 bg-accent/10 px-1.5 py-0 text-[10px] text-accent"
                            >
                              <Tag className="mr-1 h-2.5 w-2.5" aria-hidden="true" />
                              Prix négocié
                            </Badge>
                          )}
                        </div>
                        <span className="shrink-0 font-medium tabular-nums">
                          {formatMinor(it.line_total_minor, sub.currency)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <Separator className="my-4" />

            <dl className="space-y-2 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <dt>Sous-total articles</dt>
                <dd className="tabular-nums">
                  {formatMinor(preview.subtotal_minor, preview.currency)}
                </dd>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <dt>Livraison</dt>
                <dd className="tabular-nums">
                  {deliverable ? formatDeliveryFee(preview.shipping_minor, preview.currency) : '-'}
                </dd>
              </div>
            </dl>

            <Separator className="my-4" />

            <div className="flex items-baseline justify-between">
              <span className="font-semibold">{cash ? 'À payer à la remise' : 'Total à régler'}</span>
              <span className="font-display text-2xl font-bold text-primary tabular-nums">
                {formatMinor(preview.total_minor, preview.currency)}
              </span>
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={submitting || repricing || !deliverable || !provider}
              className="mt-6 w-full bg-accent font-semibold text-accent-foreground hover:bg-accent/90"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Création de la commande
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Confirmer la commande
                </>
              )}
            </Button>

            <div className="mt-4 flex items-start gap-2 rounded-xl bg-secondary/40 p-3 text-xs text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>
                Vous recevrez un code PIN à donner au vendeur ou au livreur au moment de la remise,
                après avoir vérifié l'article.
              </span>
            </div>
          </div>
        </aside>
      </form>

      {/* Quick Add Address Dialog */}
      <Dialog open={addrOpen} onOpenChange={setAddrOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nouvelle adresse</DialogTitle>
            <DialogDescription>
              Cette adresse sera enregistrée dans votre compte pour vos futures commandes.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateAddress} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="quick-label">Nom de l'adresse</Label>
                <Input
                  id="quick-label"
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="quick-recipient">Destinataire</Label>
                <Input
                  id="quick-recipient"
                  value={addrRecipient}
                  onChange={(e) => setAddrRecipient(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="quick-phone">Téléphone</Label>
                <Input
                  id="quick-phone"
                  type="tel"
                  value={addrPhone}
                  onChange={(e) => setAddrPhone(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Pays</Label>
                <RadixSelect value={addrCountry} onValueChange={setAddrCountry}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COUNTRY_OPTIONS.map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </RadixSelect>
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="quick-line">Adresse</Label>
              <Input
                id="quick-line"
                value={addrLine}
                onChange={(e) => setAddrLine(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="quick-district">Quartier</Label>
                <Input
                  id="quick-district"
                  value={addrDistrict}
                  onChange={(e) => setAddrDistrict(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="quick-city">Ville</Label>
                <CityField
                  id="quick-city"
                  value={addrCity}
                  onChange={(city) => setAddrCity(city)}
                  country={addrCountry}
                  required
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="quick-notes">Instructions (optionnel)</Label>
              <Textarea
                id="quick-notes"
                rows={2}
                value={addrNotes}
                onChange={(e) => setAddrNotes(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddrOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={addrSaving}>
                {addrSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Ajout
                  </>
                ) : (
                  'Ajouter'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
