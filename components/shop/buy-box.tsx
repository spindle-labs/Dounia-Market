'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Flag,
  Handshake,
  Heart,
  Loader2,
  MapPin,
  MessageSquare,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Truck,
} from '@/components/icons'
import { toast } from 'sonner'
import { v2Chat, v2Sellers, v2Trust } from '@/lib/v2/client'
import { formatMinor, formatRatingFromBp, parseMajorToMinor } from '@/lib/v2/money'
import { mainPhoto, smallPhoto } from '@/lib/v2/photos'
import type { DeliveryRate, ListingDetail, PublicSellerProfile, Review } from '@/lib/v2/types'
import { useAuth } from '@/stores/auth'
import { useCart } from '@/stores/cart'
import { useFavorites } from '@/stores/favorites'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
import { RadioGroup, RadioGroupChip } from '@/components/ui/radio-group'
import {
  Select as RadixSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { categoryLabel } from './categories-meta'
import { ShareButtons } from './share-buttons'
import {
  formatDateFr,
  getConditionLabel,
  formatDeliveryFee,
  getFulfillmentLabel,
  getListingStatusLabel,
  getListingTypeLabel,
  getSellerLevelLabel,
  REPORT_REASONS,
} from './v2-labels'

const MAX_RATES_SHOWN = 6

export function BuyBox({
  listing,
  deliveryRates = [],
}: {
  listing: ListingDetail
  /** What the store charges to send a parcel, by city. */
  deliveryRates?: DeliveryRate[]
}) {
  const router = useRouter()
  const pathname = usePathname()
  const user = useAuth((s) => s.user)
  const authStatus = useAuth((s) => s.status)
  const addItem = useCart((s) => s.addItem)
  const toggleFav = useFavorites((s) => s.toggle)
  const isFav = useFavorites((s) => s.items.some((i) => i.listing_id === listing.id))

  const variants = listing.variants ?? []
  const inStock = variants.filter((v) => v.stock_qty > 0)
  const [variantId, setVariantId] = useState(inStock.length === 1 ? inStock[0].id : '')
  const [variantMissing, setVariantMissing] = useState(false)
  const variant = variants.find((v) => v.id === variantId)

  const [qty, setQty] = useState(1)
  const [sellerProfile, setSellerProfile] = useState<PublicSellerProfile | null>(null)
  const [reviews, setReviews] = useState<Review[]>([])

  const [contactOpen, setContactOpen] = useState(false)
  const [initialMessage, setInitialMessage] = useState('')
  const [offerAmountInput, setOfferAmountInput] = useState('')
  const [offerQty, setOfferQty] = useState(1)
  const [contactSending, setContactSending] = useState(false)

  const [reportOpen, setReportOpen] = useState(false)
  const [reportReason, setReportReason] = useState<string>('fraud')
  const [reportDetails, setReportDetails] = useState('')
  const [reportSending, setReportSending] = useState(false)

  const ratesByCity =
    listing.currency === 'XAF' && listing.fulfillment_modes?.includes('shipping') ? deliveryRates : []

  const isOwner = Boolean(user && user.id === listing.seller_id)
  const available = listing.status === 'active' && listing.stock_qty > 0
  const maxQty = Math.max(1, variant?.stock_qty ?? (variants.length > 0 ? 1 : listing.stock_qty))
  const photo = smallPhoto(mainPhoto(listing.media))

  useEffect(() => {
    let active = true
    v2Sellers
      .getPublic(listing.seller_id)
      .then((res) => {
        if (active) setSellerProfile(res)
      })
      .catch(() => {
        // Fallback silently to SSR seller summary.
      })

    v2Trust
      .listUserReviews(listing.seller_id, { role: 'buyer_to_seller', limit: 3, offset: 0 })
      .then((res) => {
        if (active) setReviews(res.reviews ?? [])
      })
      .catch(() => {
        // Ignore review loading failures on detail card.
      })

    return () => {
      active = false
    }
  }, [listing.seller_id])

  const sellerName =
    sellerProfile?.business_name || sellerProfile?.display_name || listing.seller.display_name
  const sellerRatingBp = sellerProfile?.rating_avg_bp ?? listing.seller.rating_avg_bp
  const sellerRatingCount = sellerProfile?.rating_count ?? listing.seller.rating_count
  const sellerVerification =
    sellerProfile?.verification_status ?? listing.seller.verification_status
  const sellerTier = sellerProfile?.tier ?? listing.seller.tier

  async function handleAddToCart() {
    if (!available) return
    if (variants.length > 0 && !variant) {
      setVariantMissing(true)
      document.getElementById(`option-${inStock[0]?.id}`)?.focus()
      return
    }
    try {
      await addItem(
        {
          listingId: listing.id,
          variantId: variant?.id,
          variantLabel: variant?.label,
          sellerId: listing.seller_id,
          sellerName: listing.seller.display_name,
          storeId: listing.store_id,
          title: listing.title,
          slug: listing.slug,
          thumbnail: photo,
          currency: listing.currency,
          listPriceMinor: listing.price_minor,
          unitPriceMinor: listing.price_minor,
          stockQty: variant?.stock_qty ?? listing.stock_qty,
          listingStatus: listing.status,
        },
        qty,
      )
      toast.success('Ajouté au panier', {
        description: variant ? `${listing.title} (${variant.label})` : listing.title,
      })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Ajout au panier impossible.')
    }
  }

  async function handleFav() {
    try {
      await toggleFav({
        listing_id: listing.id,
        title: listing.title,
        slug: listing.slug,
        seller_name: listing.seller.display_name,
        photo_url: photo,
        price_minor: listing.price_minor,
        currency: listing.currency,
        status: listing.status,
        city: listing.city,
      })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Mise à jour des favoris impossible.')
    }
  }

  function requireAuth(action: () => void) {
    if (authStatus !== 'authenticated') {
      router.push(`/auth/login?next=${encodeURIComponent(pathname)}`)
      return
    }
    action()
  }

  async function handleContactSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (authStatus !== 'authenticated') {
      router.push(`/auth/login?next=${encodeURIComponent(pathname)}`)
      return
    }

    let parsedOfferMinor: number | null = null
    if (offerAmountInput.trim()) {
      try {
        parsedOfferMinor = parseMajorToMinor(offerAmountInput, listing.currency)
        if (parsedOfferMinor <= 0) {
          toast.error("Le montant de l'offre doit être supérieur à 0.")
          return
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Montant invalide.')
        return
      }
    }

    setContactSending(true)
    try {
      const conv = await v2Chat.startConversation({ listing_id: listing.id })
      if (initialMessage.trim()) {
        await v2Chat.sendMessage(conv.id, {
          body: initialMessage.trim(),
          kind: 'text',
        })
      }
      if (parsedOfferMinor !== null) {
        await v2Chat.makeOffer(conv.id, {
          amount_minor: parsedOfferMinor,
          currency: listing.currency,
          qty: Math.max(1, Math.min(offerQty, maxQty)),
        })
      }
      setContactOpen(false)
      setInitialMessage('')
      setOfferAmountInput('')
      toast.success(
        parsedOfferMinor !== null ? 'Message et offre envoyés' : 'Conversation ouverte',
      )
      router.push(`/messages?conversation=${encodeURIComponent(conv.id)}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Impossible de contacter le vendeur.')
    } finally {
      setContactSending(false)
    }
  }

  async function handleReportSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (authStatus !== 'authenticated') {
      router.push(`/auth/login?next=${encodeURIComponent(pathname)}`)
      return
    }
    setReportSending(true)
    try {
      await v2Trust.createReport({
        target_type: 'listing',
        target_id: listing.id,
        reason: reportReason,
        details: reportDetails.trim() || undefined,
      })
      setReportOpen(false)
      setReportDetails('')
      toast.success('Signalement envoyé. Merci de votre vigilance.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Signalement impossible.')
    } finally {
      setReportSending(false)
    }
  }

  return (
    <div className="space-y-5 lg:sticky lg:top-24">
      <div className="rounded-2xl bg-[#f6f7f5] p-6">
        <div className="flex flex-wrap items-center gap-2">
          {listing.category && (
            <Link
              href={`/categories/${encodeURIComponent(listing.category.slug)}`}
              className="text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              {categoryLabel(listing.category)}
            </Link>
          )}
          <Badge variant="outline" className="border-0 bg-white text-[11px] text-foreground shadow-xs">
            {getConditionLabel(listing.condition)}
          </Badge>
          <Badge variant="secondary" className="bg-white/80 text-[11px] text-foreground/85">
            {getListingTypeLabel(listing.listing_type)}
          </Badge>
          {listing.is_negotiable && (
            <Badge className="border-0 bg-accent/12 text-[11px] text-accent hover:bg-accent/12">
              <Handshake size={12} className="mr-1" aria-hidden="true" />
              Prix négociable
            </Badge>
          )}
        </div>

        <h1 className="mt-3 text-2xl font-semibold leading-tight tracking-[-0.02em] text-foreground md:text-[28px]">
          {listing.title}
        </h1>

        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={15} accent="var(--accent)" aria-hidden="true" />
            {[listing.district, listing.city].filter(Boolean).join(', ')}
          </span>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <span className="font-mono text-3xl font-semibold tracking-tight text-foreground tabular-nums">
            {formatMinor(listing.price_minor, listing.currency)}
          </span>
          <Badge className={cn('border-0 text-xs', available ? 'bg-accent/12 text-accent' : 'bg-white text-muted-foreground')}>
            {available
              ? `${variant?.stock_qty ?? listing.stock_qty} en stock`
              : getListingStatusLabel(listing.status)}
          </Badge>
        </div>

        {(listing.fulfillment_modes?.length ?? 0) > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {listing.fulfillment_modes?.map((mode) => (
              <span
                key={mode}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-foreground shadow-xs"
              >
                {mode === 'pickup' ? (
                  <Package size={14} accent="var(--accent)" aria-hidden="true" />
                ) : (
                  <Truck size={14} accent="var(--accent)" aria-hidden="true" />
                )}
                {getFulfillmentLabel(mode)}
                {mode === 'local_delivery' && (
                  <span className="text-muted-foreground tabular-nums">
                    {formatDeliveryFee(listing.local_delivery_fee_minor, listing.currency)}
                  </span>
                )}
                {mode === 'shipping' && ratesByCity.length === 0 && (
                  <span className="text-muted-foreground tabular-nums">
                    {formatDeliveryFee(listing.shipping_fee_minor, listing.currency)}
                  </span>
                )}
              </span>
            ))}
          </div>
        )}

        {ratesByCity.length > 0 && (
          <div className="mt-4 text-sm">
            <p className="font-medium">Frais d'expédition</p>
            <dl className="mt-1.5 space-y-1 text-muted-foreground">
              {ratesByCity.slice(0, MAX_RATES_SHOWN).map((r) => (
                <div key={r.city} className="flex justify-between gap-4">
                  <dt>{r.city}</dt>
                  <dd className="tabular-nums">{formatDeliveryFee(r.fee_minor, 'XAF')}</dd>
                </div>
              ))}
              {ratesByCity.length > MAX_RATES_SHOWN && (
                <div className="flex justify-between gap-4">
                  <dt>{ratesByCity.length - MAX_RATES_SHOWN} autres villes</dt>
                  <dd>Prix à la commande</dd>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <dt>Ailleurs</dt>
                <dd className="tabular-nums">
                  {formatDeliveryFee(listing.shipping_fee_minor, listing.currency)}
                </dd>
              </div>
            </dl>
          </div>
        )}

        <Separator className="my-5 bg-foreground/8" />

        {variants.length > 0 && (
          <div className="mb-5">
            <p id="options-label" className="text-sm font-medium">
              Option
            </p>
            <RadioGroup
              value={variantId}
              onValueChange={(id) => {
                setVariantId(id)
                setVariantMissing(false)
                setQty((q) => Math.min(q, Math.max(1, variants.find((v) => v.id === id)?.stock_qty ?? 1)))
              }}
              disabled={!available || isOwner}
              aria-labelledby="options-label"
              aria-describedby={variantMissing ? 'options-error' : undefined}
              className="mt-2 flex flex-wrap gap-2"
            >
              {variants.map((v) => (
                <RadioGroupChip key={v.id} id={`option-${v.id}`} value={v.id} disabled={v.stock_qty === 0}>
                  {v.label}
                  {v.stock_qty === 0 && <span className="sr-only"> (épuisé)</span>}
                </RadioGroupChip>
              ))}
            </RadioGroup>
            {variantMissing && (
              <p id="options-error" role="alert" className="mt-2 text-sm text-destructive">
                Choisissez une option avant d'ajouter l'article au panier.
              </p>
            )}
          </div>
        )}

        {available && !isOwner && (
          <div className="mb-4 flex items-center gap-4">
            <span className="text-sm font-medium">Quantité</span>
            <div className="flex items-center rounded-full bg-white shadow-xs">
              <button
                type="button"
                aria-label="Diminuer la quantité"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="flex h-9 w-9 items-center justify-center rounded-l-full text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
                disabled={qty <= 1}
              >
                <Minus size={15} aria-hidden="true" />
              </button>
              <span className="w-8 text-center font-mono text-sm font-semibold tabular-nums" aria-live="polite">
                {qty}
              </span>
              <button
                type="button"
                aria-label="Augmenter la quantité"
                onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                disabled={qty >= maxQty}
                className="flex h-9 w-9 items-center justify-center rounded-r-full text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
              >
                <Plus size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {isOwner ? (
          <Button asChild size="lg" variant="outline" className="w-full rounded-full border-0 bg-white shadow-xs">
            <Link href="/vendeur/produits">Gérer mon annonce</Link>
          </Button>
        ) : (
          <div className="space-y-2.5">
            <div className="flex gap-2.5">
              <Button
                onClick={handleAddToCart}
                disabled={!available}
                size="lg"
                className="h-11 flex-1 rounded-full bg-accent text-sm font-medium text-accent-foreground hover:bg-accent/90"
              >
                <ShoppingBag size={16} aria-hidden="true" />
                {available ? 'Ajouter au panier' : getListingStatusLabel(listing.status)}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon-lg"
                className="h-11 w-11 rounded-full border-0 bg-white shadow-xs hover:bg-white/80"
                onClick={handleFav}
                aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                aria-pressed={isFav}
              >
                <Heart
                  size={18}
                  color={isFav ? 'var(--accent)' : undefined}
                  fill={isFav ? 'var(--accent)' : 'none'}
                  aria-hidden="true"
                />
              </Button>
            </div>

            <Button
              type="button"
              variant="outline"
              size="lg"
              className="h-11 w-full rounded-full border-0 bg-white text-sm font-medium text-foreground shadow-xs hover:bg-white/80"
              onClick={() => requireAuth(() => setContactOpen(true))}
            >
              <MessageSquare size={16} accent="var(--accent)" aria-hidden="true" />
              {listing.is_negotiable
                ? 'Contacter / Faire une offre'
                : 'Contacter le vendeur'}
            </Button>
          </div>
        )}

        {available && <ShareButtons listing={listing} quiet={!isOwner} className="mt-2.5" />}

        <div className="mt-5 flex items-start gap-2.5 rounded-xl bg-white/80 p-3.5 text-xs text-muted-foreground">
          <ShieldCheck size={16} accent="var(--accent)" className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            Le vendeur reçoit l'argent seulement après la remise, confirmée par votre code PIN.
          </span>
        </div>
      </div>

      {/* Seller Card */}
      <div className="rounded-2xl bg-[#f6f7f5] p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-foreground shadow-xs">
              <Store size={20} accent="var(--accent)" aria-hidden="true" />
            </span>
            <div>
              <p className="font-semibold text-foreground">{sellerName}</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <Star size={13} color="var(--accent)" fill="var(--accent)" aria-hidden="true" />
                  {sellerRatingCount > 0
                    ? `${formatRatingFromBp(sellerRatingBp)} (${sellerRatingCount} avis)`
                    : 'Nouveau vendeur'}
                </span>
                {sellerVerification !== 'verified' && (
                  <span>· {getSellerLevelLabel(sellerTier)}</span>
                )}
              </div>
            </div>
          </div>
          {sellerVerification === 'verified' && (
            <Badge className="border-0 bg-accent/12 text-xs text-accent hover:bg-accent/12">
              <ShieldCheck size={12} className="mr-1" aria-hidden="true" />
              {getSellerLevelLabel(sellerTier)}
            </Badge>
          )}
        </div>

        {(sellerProfile?.bio || listing.store?.name) && (
          <div className="mt-3 space-y-1 text-xs text-muted-foreground">
            {listing.store?.name && (
              <p>
                Boutique : <span className="font-medium text-foreground">{listing.store.name}</span>
              </p>
            )}
            {sellerProfile?.bio && <p className="line-clamp-3">{sellerProfile.bio}</p>}
          </div>
        )}

        {reviews.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-foreground/8 pt-3">
            <p className="text-[11px] font-semibold text-muted-foreground">
              Derniers avis vérifiés
            </p>
            {reviews.map((rev) => (
              <div key={rev.id} className="rounded-xl bg-white p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-0.5">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} size={12} color="var(--accent)" fill="var(--accent)" aria-hidden="true" />
                    ))}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {formatDateFr(rev.created_at)}
                  </span>
                </div>
                {rev.comment && <p className="mt-1 text-foreground/90">{rev.comment}</p>}
              </div>
            ))}
          </div>
        )}

        {!isOwner && (
          <div className="mt-4 flex justify-end border-t border-foreground/8 pt-3">
            <button
              type="button"
              onClick={() => requireAuth(() => setReportOpen(true))}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-destructive"
            >
              <Flag size={13} aria-hidden="true" />
              Signaler cette annonce
            </button>
          </div>
        )}
      </div>

      {/* Contact / Offer Dialog */}
      <Dialog open={contactOpen} onOpenChange={setContactOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Contacter le vendeur</DialogTitle>
            <DialogDescription>
              Posez une question ou proposez un prix pour {listing.title}. Les numéros et les liens
              sont masqués avant le paiement.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleContactSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="contact-message">Message (optionnel si vous faites une offre)</Label>
              <Textarea
                id="contact-message"
                rows={3}
                value={initialMessage}
                onChange={(e) => setInitialMessage(e.target.value)}
                placeholder="Bonjour, cet article est-il toujours disponible ?"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-[1fr_110px]">
              <div className="space-y-1.5">
                <Label htmlFor="offer-amount">
                  Offre de prix ({listing.currency}, optionnel)
                </Label>
                <Input
                  id="offer-amount"
                  inputMode="decimal"
                  value={offerAmountInput}
                  onChange={(e) => setOfferAmountInput(e.target.value)}
                  placeholder={`Ex: ${listing.price_minor}`}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="offer-qty">Quantité</Label>
                <Input
                  id="offer-qty"
                  type="number"
                  min={1}
                  max={maxQty}
                  value={offerQty}
                  onChange={(e) => setOfferQty(Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setContactOpen(false)}
                disabled={contactSending}
              >
                Annuler
              </Button>
              <Button
                type="submit"
                disabled={
                  contactSending || (!initialMessage.trim() && !offerAmountInput.trim())
                }
              >
                {contactSending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Envoi
                  </>
                ) : (
                  'Envoyer et ouvrir la messagerie'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Report Dialog */}
      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Signaler cette annonce</DialogTitle>
            <DialogDescription>
              Notre équipe examinera votre signalement.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleReportSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Motif</Label>
              <RadixSelect value={reportReason} onValueChange={setReportReason}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REPORT_REASONS.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </RadixSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="report-details">Précisions (optionnel)</Label>
              <Textarea
                id="report-details"
                rows={3}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Décrivez le problème."
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReportOpen(false)}
                disabled={reportSending}
              >
                Annuler
              </Button>
              <Button type="submit" variant="destructive" disabled={reportSending}>
                {reportSending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Envoi
                  </>
                ) : (
                  'Envoyer le signalement'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
