'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import {
  HeartOrganIcon,
  PlusAddIcon,
  ShoppingBagIcon,
  StarFavoriteIcon,
} from '@/components/icons'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { formatMinor, formatRatingFromBp } from '@/lib/v2/money'
import { reduction } from '@/lib/v2/prices'
import { smallPhoto } from '@/lib/v2/photos'
import type { ListingSummary } from '@/lib/v2/types'
import { useCart } from '@/stores/cart'
import { useFavorites } from '@/stores/favorites'
import { getConditionLabel, getListingStatusLabel } from './v2-labels'

export function ProductCard({ listing }: { listing: ListingSummary }) {
  const router = useRouter()
  const addItem = useCart((s) => s.addItem)
  const toggleFav = useFavorites((s) => s.toggle)
  const isFav = useFavorites((s) => s.items.some((i) => i.listing_id === listing.id))

  const href = `/produit/${encodeURIComponent(listing.slug || listing.id)}`
  const image = smallPhoto(listing.primary_media)
  const available = listing.status === 'active' && listing.stock_qty > 0
  const hasRating = listing.seller.rating_count > 0
  const off = reduction(listing)

  async function add(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (!available) return
    // An option to choose, or a price that depends on the quantity: both are on the page of the article.
    if (listing.has_variants || listing.has_quantity_prices) {
      router.push(href)
      return
    }
    try {
      await addItem({
        listingId: listing.id,
        sellerId: listing.seller_id,
        sellerName: listing.seller.display_name,
        storeId: listing.store_id,
        title: listing.title,
        slug: listing.slug,
        thumbnail: image,
        currency: listing.currency,
        listPriceMinor: listing.price_minor,
        unitPriceMinor: listing.price_minor,
        stockQty: listing.stock_qty,
        listingStatus: listing.status,
      })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Ajout au panier impossible.')
    }
  }

  async function fav(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    try {
      await toggleFav({
        listing_id: listing.id,
        title: listing.title,
        slug: listing.slug,
        seller_name: listing.seller.display_name,
        photo_url: image,
        price_minor: listing.price_minor,
        currency: listing.currency,
        status: listing.status,
        city: listing.city,
      })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Mise à jour des favoris impossible.')
    }
  }

  return (
    <article className="group flex h-full flex-col">
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl bg-secondary">
        <Link href={href} className="block h-full w-full">
          {image ? (
            <Image
              src={image}
              alt={listing.title}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className={cn(
                'object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]',
                !available && 'opacity-60 grayscale',
              )}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-muted-foreground">
              <ShoppingBagIcon size={30} accent="var(--accent)" aria-hidden="true" />
            </div>
          )}
        </Link>

        {!available ? (
          <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-full bg-foreground/85 px-2.5 py-0.5 text-[11px] font-medium text-background backdrop-blur-sm">
            {getListingStatusLabel(listing.status)}
          </span>
        ) : off !== null ? (
          <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-full bg-accent px-2.5 py-0.5 font-mono text-[11px] font-semibold text-accent-foreground tabular-nums">
            -{off} %
          </span>
        ) : listing.condition === 'new' ? (
          <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-medium text-foreground shadow-xs backdrop-blur-sm">
            Neuf
          </span>
        ) : null}

        <button
          type="button"
          aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          aria-pressed={isFav}
          onClick={fav}
          className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-foreground/80 shadow-xs backdrop-blur-sm transition-transform duration-150 hover:scale-105 hover:bg-white hover:text-foreground active:scale-95"
        >
          <HeartOrganIcon
            size={16}
            color={isFav ? 'var(--accent)' : undefined}
            fill={isFav ? 'var(--accent)' : 'none'}
            aria-hidden="true"
          />
        </button>

        {available && (
          <button
            type="button"
            aria-label={
              listing.has_variants
                ? `Choisir une option de ${listing.title}`
                : listing.has_quantity_prices
                  ? `Choisir la quantité de ${listing.title}`
                  : `Ajouter ${listing.title} au panier`
            }
            onClick={add}
            className="absolute bottom-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-foreground shadow-xs backdrop-blur-sm transition-all duration-150 hover:bg-accent hover:text-white active:scale-95"
          >
            <PlusAddIcon size={15} bold aria-hidden="true" />
          </button>
        )}
      </div>

      <Link href={href} className="mt-2.5 flex flex-1 flex-col px-0.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <span className="whitespace-nowrap font-mono text-[13.5px] font-semibold tracking-tight tabular-nums text-foreground sm:text-base">
            {formatMinor(listing.price_minor, listing.currency)}
          </span>
          {off !== null && listing.regular_price_minor ? (
            <s className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums sm:text-xs">
              <span className="sr-only">au lieu de </span>
              {formatMinor(listing.regular_price_minor, listing.currency)}
            </s>
          ) : (
            listing.has_quantity_prices && (
              <span className="shrink-0 text-[10.5px] font-medium text-accent sm:text-[11px]">Moins cher par lot</span>
            )
          )}
        </div>

        <h3 className="mt-0.5 truncate text-[13.5px] font-normal text-foreground/90 transition-colors group-hover:text-accent">
          {listing.title}
        </h3>

        <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="truncate">
            {getConditionLabel(listing.condition)} · {listing.city}
          </span>
          {hasRating && (
            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] tabular-nums text-foreground/75">
              <StarFavoriteIcon size={12} color="var(--accent)" fill="var(--accent)" aria-hidden="true" />
              {formatRatingFromBp(listing.seller.rating_avg_bp)}
            </span>
          )}
        </div>
      </Link>
    </article>
  )
}
