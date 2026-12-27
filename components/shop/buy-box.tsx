'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Flag,
  Heart,
  MapPin,
  Package,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
} from '@/components/icons'
import { toast } from 'sonner'
import { createIdempotencyKey, v2Sellers, v2Trust } from '@/lib/v2/client'
import { formatMinor, formatRatingFromBp, multiplyMinor } from '@/lib/v2/money'
import { mainPhoto, smallPhoto } from '@/lib/v2/photos'
import { shopName } from '@/lib/v2/shop-name'
import { promotionEnd, reduction, unitPriceFor } from '@/lib/v2/prices'
import type { DeliveryRate, ListingDetail, PublicSellerProfile, Review } from '@/lib/v2/types'
import { useAuth } from '@/stores/auth'
import { useCart } from '@/stores/cart'
import { useFavorites } from '@/stores/favorites'
import { Button } from '@/components/ui/button'
import { RadioGroup, RadioGroupChip } from '@/components/ui/radio-group'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import { ContactDialog, type ContactPurpose } from './contact-dialog'
import { FollowButton } from './follow-button'
import { QuantityField } from './quantity-field'
import { ReportDialog } from './report-dialog'
import { ShareButtons } from './share-buttons'
import {
  formatDateFr,
  getConditionLabel,
  formatDeliveryFee,
  getFulfillmentLabel,
  getListingStatusLabel,
  getSellerLevelLabel,
} from './v2-labels'

const MAX_RATES_SHOWN = 6
const FEW_LEFT = 5
const MAX_QTY = 1000

const quietLink =
  'inline-flex min-h-9 items-center text-[13px] font-medium text-foreground underline decoration-foreground/25 underline-offset-4 transition-colors hover:decoration-accent hover:text-accent'

export function BuyBox({
  listing,
  questionCount,
  deliveryRates = [],
}: {
  listing: ListingDetail
  questionCount: number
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

  const [wantedQty, setQty] = useState(1)
  const [adding, setAdding] = useState(false)
  const [sellerProfile, setSellerProfile] = useState<PublicSellerProfile | null>(null)
  const [reviews, setReviews] = useState<Review[]>([])
  const [contact, setContact] = useState<ContactPurpose | null>(null)
  const [reporting, setReporting] = useState(false)
  const buyButton = useRef<HTMLButtonElement>(null)
  const buttonOnScreen = useOnScreen(buyButton)

  const ratesByCity =
    listing.currency === 'XAF' && listing.fulfillment_modes?.includes('shipping') ? deliveryRates : []

  const isOwner = Boolean(user && user.id === listing.seller_id)
  const available = listing.status === 'active' && listing.stock_qty > 0
  const stock = variant?.stock_qty ?? listing.stock_qty
  const maxQty = Math.max(1, Math.min(stock, MAX_QTY))
  const qty = Math.min(wantedQty, maxQty)
  const photo = smallPhoto(mainPhoto(listing.media))

  const off = reduction(listing)
  const tiers = (listing.quantity_prices ?? []).filter((t) => t.price_minor < listing.price_minor)
  const unitPrice = unitPriceFor(listing.price_minor, tiers, qty)
  const steps = [{ min_qty: 1, price_minor: listing.price_minor }, ...tiers]
  const reached = steps.filter((s) => qty >= s.min_qty).length - 1

  useEffect(() => {
    let active = true
    v2Sellers
      .getPublic(listing.seller_id)
      .then((res) => {
        if (active) setSellerProfile(res)
      })
      .catch(() => {
        // The page already has a summary of the seller.
      })

    v2Trust
      .listUserReviews(listing.seller_id, { role: 'buyer_to_seller', limit: 3, offset: 0 })
      .then((res) => {
        if (active) setReviews(res.reviews ?? [])
      })
      .catch(() => {
        // The page is complete without the latest reviews.
      })

    return () => {
      active = false
    }
  }, [listing.seller_id])

  const person = listing.seller.display_name
  const sellerName = sellerProfile ? shopName(sellerProfile) : person
  const sellerRatingBp = sellerProfile?.rating_avg_bp ?? listing.seller.rating_avg_bp
  const sellerRatingCount = sellerProfile?.rating_count ?? listing.seller.rating_count
  const verified = (sellerProfile?.verification_status ?? listing.seller.verification_status) === 'verified'
  const sellerTier = sellerProfile?.tier ?? listing.seller.tier
  const shopHref = `/boutique/${encodeURIComponent(listing.seller_id)}`

  /** Shows what is missing before the article can be bought. */
  function optionChosen(): boolean {
    if (variants.length === 0 || variant) return true
    setVariantMissing(true)
    document.getElementById(`option-${inStock[0]?.id}`)?.focus()
    return false
  }

  function handleBuyNow() {
    if (!available || !optionChosen()) return
    const params = new URLSearchParams({ article: listing.id })
    if (variant) params.set('option', variant.id)
    params.set('quantite', String(qty))
    params.set('achat', createIdempotencyKey())
    router.push(`/checkout?${params}`)
  }

  async function handleAddToCart() {
    if (!available || !optionChosen()) return
    setAdding(true)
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
          quantityPrices: tiers,
          stockQty: stock,
          listingStatus: listing.status,
        },
        qty,
      )
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Ajout au panier impossible.')
    } finally {
      setAdding(false)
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

  return (
    <div className="space-y-5 lg:sticky lg:top-24">
      <div className="rounded-2xl bg-[#f6f7f5] p-5 sm:p-6">
        <h1 className="text-2xl font-semibold leading-tight tracking-[-0.02em] text-foreground md:text-[28px]">
          {listing.title}
        </h1>

        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{getConditionLabel(listing.condition)}</span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={15} accent="var(--accent)" aria-hidden="true" />
            {[listing.district, listing.city].filter(Boolean).join(', ')}
          </span>
        </p>

        <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-mono text-3xl font-semibold tracking-tight text-foreground tabular-nums">
            {formatMinor(listing.price_minor, listing.currency)}
          </span>
          {off !== null && listing.regular_price_minor && (
            <>
              <s className="font-mono text-base text-muted-foreground tabular-nums">
                <span className="sr-only">au lieu de </span>
                {formatMinor(listing.regular_price_minor, listing.currency)}
              </s>
              <span className="font-mono text-base font-semibold text-accent tabular-nums">-{off} %</span>
            </>
          )}
        </div>
        {off !== null && listing.promo_ends_at && (
          <p className="mt-1 text-[13px] text-muted-foreground">
            Promotion jusqu&apos;au {promotionEnd(listing.promo_ends_at)}
          </p>
        )}

        {tiers.length > 0 && (
          <div className="mt-4">
            <p id="tiers-label" className="text-sm font-medium">
              Prix par quantité
            </p>
            <ul aria-labelledby="tiers-label" className="mt-1.5 divide-y divide-foreground/8 border-t border-foreground/8">
              {steps.map((step, i) => {
                const last = steps[i + 1] ? steps[i + 1].min_qty - 1 : null
                const current = i === reached
                return (
                  <li key={step.min_qty}>
                    <button
                      type="button"
                      onClick={() => setQty(step.min_qty)}
                      disabled={!available || isOwner || step.min_qty > maxQty}
                      aria-pressed={current}
                      className={cn(
                        'flex min-h-10 w-full items-center justify-between gap-4 text-sm transition-colors enabled:hover:text-accent disabled:cursor-default',
                        current ? 'font-semibold text-foreground' : 'text-muted-foreground',
                      )}
                    >
                      <span className="tabular-nums">
                        {last === null
                          ? `${step.min_qty} et plus`
                          : last === step.min_qty
                            ? step.min_qty
                            : `${step.min_qty} à ${last}`}
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatMinor(step.price_minor, listing.currency)}
                        <span className="font-sans font-normal text-muted-foreground"> l&apos;unité</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        <Separator className={cn('mb-5 bg-foreground/8', tiers.length === 0 && 'mt-5')} />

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
                Choisissez d&apos;abord une option.
              </p>
            )}
          </div>
        )}

        {isOwner ? (
          <Button asChild size="lg" variant="outline" className="w-full rounded-full border-0 bg-white shadow-xs">
            <Link href="/vendeur/produits">Gérer mon annonce</Link>
          </Button>
        ) : available ? (
          <>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
              <div className="flex items-center gap-3">
                {maxQty > 1 && <QuantityField value={qty} max={maxQty} onChange={setQty} />}
                <p className={cn('text-[13px]', stock <= FEW_LEFT ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                  {stock === 1
                    ? "Il n'en reste qu'un"
                    : stock <= FEW_LEFT
                      ? `Il en reste ${stock}`
                      : `${stock} en stock`}
                </p>
              </div>
              {qty > 1 && (
                <p className="text-right text-[13px] text-muted-foreground" aria-live="polite">
                  Total{' '}
                  <span className="font-mono text-lg font-semibold text-foreground tabular-nums">
                    {formatMinor(multiplyMinor(unitPrice, qty), listing.currency)}
                  </span>
                </p>
              )}
            </div>

            <div className="space-y-2.5">
              <Button
                ref={buyButton}
                onClick={handleBuyNow}
                size="lg"
                className="h-12 w-full rounded-full bg-accent text-[15px] font-semibold text-accent-foreground hover:bg-accent/90"
              >
                Acheter maintenant
              </Button>
              <div className="flex gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={handleAddToCart}
                  disabled={adding}
                  className="h-12 flex-1 rounded-full border-0 bg-white text-sm font-medium text-foreground shadow-xs hover:bg-white/80"
                >
                  <ShoppingBag size={16} accent="var(--accent)" aria-hidden="true" />
                  Ajouter au panier
                </Button>
                <FavouriteButton active={isFav} onClick={handleFav} />
              </div>
            </div>
          </>
        ) : (
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm">
              <span className="font-semibold">{listing.stock_qty === 0 ? 'Épuisé' : getListingStatusLabel(listing.status)}.</span>{' '}
              <span className="text-muted-foreground">
                {isFav
                  ? "Vous serez averti s'il revient en stock."
                  : "Ajoutez-le à vos favoris pour être averti s'il revient."}
              </span>
            </p>
            <FavouriteButton active={isFav} onClick={handleFav} />
          </div>
        )}

        {!isOwner && available && (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-5">
            <a href="#questions" className={quietLink}>
              {questionCount > 0
                ? `Lire ${questionCount === 1 ? 'la question' : `les ${questionCount} questions`}`
                : 'Poser une question'}
            </a>
            {listing.is_negotiable && (
              <button type="button" className={quietLink} onClick={() => requireAuth(() => setContact('offer'))}>
                Proposer un prix
              </button>
            )}
          </div>
        )}

        {(listing.fulfillment_modes?.length ?? 0) > 0 && (
          <dl className="mt-4 space-y-2 border-t border-foreground/8 pt-4 text-sm">
            {listing.fulfillment_modes?.map((mode) => {
              const Icon = mode === 'pickup' ? Package : Truck
              return (
                <div key={mode} className="flex items-center justify-between gap-4">
                  <dt className="inline-flex items-center gap-2">
                    <Icon size={16} accent="var(--accent)" aria-hidden="true" />
                    {getFulfillmentLabel(mode)}
                  </dt>
                  <dd className="text-muted-foreground tabular-nums">
                    {mode === 'pickup'
                      ? 'Gratuit'
                      : mode === 'local_delivery'
                        ? formatDeliveryFee(listing.local_delivery_fee_minor, listing.currency)
                        : ratesByCity.length === 0 && formatDeliveryFee(listing.shipping_fee_minor, listing.currency)}
                  </dd>
                </div>
              )
            })}
            {ratesByCity.slice(0, MAX_RATES_SHOWN).map((r) => (
              <div key={r.city} className="flex justify-between gap-4 pl-6 text-[13px] text-muted-foreground">
                <dt>{r.city}</dt>
                <dd className="tabular-nums">{formatDeliveryFee(r.fee_minor, 'XAF')}</dd>
              </div>
            ))}
            {ratesByCity.length > MAX_RATES_SHOWN && (
              <div className="flex justify-between gap-4 pl-6 text-[13px] text-muted-foreground">
                <dt>{ratesByCity.length - MAX_RATES_SHOWN} autres villes</dt>
                <dd>Prix à la commande</dd>
              </div>
            )}
            {ratesByCity.length > 0 && (
              <div className="flex justify-between gap-4 pl-6 text-[13px] text-muted-foreground">
                <dt>Ailleurs</dt>
                <dd className="tabular-nums">{formatDeliveryFee(listing.shipping_fee_minor, listing.currency)}</dd>
              </div>
            )}
          </dl>
        )}

        <p className="mt-4 flex items-start gap-2.5 border-t border-foreground/8 pt-4 text-[13px] leading-relaxed text-muted-foreground">
          <ShieldCheck size={16} accent="var(--accent)" className="mt-0.5 shrink-0" aria-hidden="true" />
          Le vendeur reçoit l&apos;argent seulement après la remise, confirmée par votre code PIN.
        </p>

        {available && <ShareButtons listing={listing} quiet={!isOwner} className="mt-3" />}
      </div>

      <div className="rounded-2xl bg-[#f6f7f5] p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-semibold">
              <Link href={shopHref} className="truncate text-foreground hover:text-accent">
                {sellerName}
              </Link>
              {verified && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-accent">
                  <ShieldCheck size={13} aria-hidden="true" />
                  {getSellerLevelLabel(sellerTier)}
                </span>
              )}
            </p>
            {sellerName !== person && <p className="mt-0.5 text-[13px] text-muted-foreground">Tenue par {person}</p>}
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[13px] text-muted-foreground">
              {sellerRatingCount > 0 ? (
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Star size={13} color="var(--accent)" fill="var(--accent)" aria-hidden="true" />
                  {formatRatingFromBp(sellerRatingBp)} ({sellerRatingCount} avis)
                </span>
              ) : (
                <span>Nouveau vendeur</span>
              )}
              {Boolean(sellerProfile?.follower_count) && (
                <span className="tabular-nums">
                  · {sellerProfile!.follower_count} abonné{sellerProfile!.follower_count > 1 ? 's' : ''}
                </span>
              )}
            </p>
          </div>
          <FollowButton
            seller={{ seller_id: listing.seller_id, name: sellerName, city: sellerProfile?.city, verified, active_listings: 0 }}
            onChange={(following) =>
              setSellerProfile((p) => p && { ...p, follower_count: Math.max(0, p.follower_count + (following ? 1 : -1)) })
            }
            className="shrink-0"
          />
        </div>

        {sellerProfile?.bio && (
          <p className="mt-3 line-clamp-3 text-[13px] leading-relaxed text-muted-foreground">{sellerProfile.bio}</p>
        )}

        {reviews.length > 0 && (
          <ul aria-label="Derniers avis vérifiés" className="mt-4 divide-y divide-foreground/8 border-t border-foreground/8 text-[13px]">
            {reviews.map((rev) => (
              <li key={rev.id} className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${rev.rating} sur 5`}>
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} size={12} color="var(--accent)" fill="var(--accent)" aria-hidden="true" />
                    ))}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">{formatDateFr(rev.created_at)}</span>
                </div>
                {rev.comment && <p className="mt-1 text-foreground/90">{rev.comment}</p>}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-x-5 border-t border-foreground/8 pt-3">
          <Link href={shopHref} className={quietLink}>
            Voir la boutique
          </Link>
          {!isOwner && (
            <>
              <button type="button" className={quietLink} onClick={() => requireAuth(() => setContact('message'))}>
                Écrire au vendeur
              </button>
              <button
                type="button"
                onClick={() => requireAuth(() => setReporting(true))}
                className="ml-auto inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-destructive"
              >
                <Flag size={13} aria-hidden="true" />
                Signaler
              </button>
            </>
          )}
        </div>
      </div>

      <ContactDialog
        key={contact ?? 'closed'}
        listing={listing}
        purpose={contact}
        maxQty={maxQty}
        onClose={() => setContact(null)}
      />
      {available && !isOwner && !buttonOnScreen && (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 flex items-center justify-between gap-4 border-t border-border bg-white px-4 py-2.5 md:hidden">
          <p className="min-w-0 font-mono text-lg font-semibold tabular-nums">
            {formatMinor(multiplyMinor(unitPrice, qty), listing.currency)}
            {qty > 1 && <span className="block font-sans text-xs font-normal text-muted-foreground">pour {qty} articles</span>}
          </p>
          <Button
            onClick={handleBuyNow}
            className="h-11 shrink-0 rounded-full bg-accent px-7 text-[15px] font-semibold text-accent-foreground hover:bg-accent/90"
          >
            Acheter
          </Button>
        </div>
      )}
      <ReportDialog target={reporting ? { type: 'listing', id: listing.id } : null} onClose={() => setReporting(false)} />
    </div>
  )
}

/** Whether an element is on the screen. True until it is measured, so that nothing flashes. */
function useOnScreen(ref: React.RefObject<HTMLElement | null>): boolean {
  const [onScreen, setOnScreen] = useState(true)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting))
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return onScreen
}

function FavouriteButton({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="outline"
      size="icon-lg"
      className="h-12 w-12 shrink-0 rounded-full border-0 bg-white shadow-xs hover:bg-white/80"
      onClick={onClick}
      aria-label={active ? 'Retirer des favoris' : 'Ajouter aux favoris'}
      aria-pressed={active}
    >
      <Heart
        size={19}
        color={active ? 'var(--accent)' : undefined}
        fill={active ? 'var(--accent)' : 'none'}
        aria-hidden="true"
      />
    </Button>
  )
}
