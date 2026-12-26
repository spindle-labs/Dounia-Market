'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Heart, Plus, ShoppingBag, X } from '@/components/icons'
import { toast } from 'sonner'
import { useFavorites } from '@/stores/favorites'
import { useCart } from '@/stores/cart'
import { v2Catalog } from '@/lib/v2/client'
import { formatMinor } from '@/lib/v2/money'
import { mainPhoto, smallPhoto } from '@/lib/v2/photos'
import type { FavoriteItem } from '@/lib/v2/types'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { getListingStatusLabel } from '@/components/shop/v2-labels'
import { cn } from '@/lib/utils'

export default function FavorisPage() {
  const items = useFavorites((s) => s.items)
  const remove = useFavorites((s) => s.remove)
  const addItem = useCart((s) => s.addItem)
  const router = useRouter()

  async function add(fav: FavoriteItem) {
    if (fav.status !== 'active') return
    try {
      // A favourite may be old: read what the listing is now.
      const listing = await v2Catalog.getListing(fav.listing_id)
      if (listing.variants?.length) {
        router.push(`/produit/${encodeURIComponent(listing.slug || listing.id)}`)
        return
      }
      await addItem({
        listingId: listing.id,
        sellerId: listing.seller_id,
        sellerName: listing.seller.display_name,
        storeId: listing.store_id,
        title: listing.title,
        slug: listing.slug,
        thumbnail: smallPhoto(mainPhoto(listing.media)),
        currency: listing.currency,
        listPriceMinor: listing.price_minor,
        unitPriceMinor: listing.price_minor,
        stockQty: listing.stock_qty,
        listingStatus: listing.status,
      })
      toast.success('Ajouté au panier', { description: fav.title })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Ajout au panier impossible.')
    }
  }

  async function handleRemove(listingId: string) {
    try {
      await remove(listingId)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Suppression impossible.')
    }
  }

  return (
    <div className="container-page py-10 md:py-14">
      <header className="mb-8">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Mes favoris</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {items.length > 0
            ? `${items.length} annonce${items.length > 1 ? 's' : ''} enregistrée${items.length > 1 ? 's' : ''}.`
            : 'Retrouvez ici les annonces que vous mettez de côté.'}
        </p>
      </header>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 px-6 py-20 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
            <Heart className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <p className="mt-4 font-display text-lg font-semibold">Aucun favori pour le moment</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Parcourez le catalogue et touchez le cœur des annonces que vous voulez retrouver.
          </p>
          <Button asChild className="mt-6">
            <Link href="/catalogue">Découvrir le catalogue</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((fav) => {
            const href = `/produit/${encodeURIComponent(fav.slug || fav.listing_id)}`
            const available = fav.status === 'active'
            return (
              <article
                key={fav.listing_id}
                className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all duration-300 hover:-translate-y-1 hover:shadow-soft"
              >
                <div className="relative">
                  <Link
                    href={href}
                    className="relative flex aspect-square items-center justify-center bg-secondary/40 text-muted-foreground"
                  >
                    {fav.photo_url ? (
                      <Image
                        src={fav.photo_url}
                        alt={fav.title}
                        fill
                        sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                        className={cn('object-cover', !available && 'opacity-60')}
                      />
                    ) : (
                      <ShoppingBag className="h-9 w-9" strokeWidth={1.25} aria-hidden="true" />
                    )}
                  </Link>
                  {!available && (
                    <Badge className="absolute left-3 top-3 bg-foreground/85 text-[10px] text-background">
                      {getListingStatusLabel(fav.status)}
                    </Badge>
                  )}
                  <button
                    type="button"
                    aria-label="Retirer des favoris"
                    onClick={() => handleRemove(fav.listing_id)}
                    className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card/90 text-muted-foreground backdrop-blur transition-colors hover:text-destructive"
                  >
                    <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <Link href={href} className="font-medium leading-snug transition-colors hover:text-primary">
                    <h2 className="line-clamp-2 min-h-[2.5rem] text-sm">{fav.title}</h2>
                  </Link>
                  <p className="mt-1.5 truncate text-xs text-muted-foreground">
                    {[fav.seller_name, fav.city].filter(Boolean).join(' · ')}
                  </p>

                  <div className="mt-auto flex items-end justify-between gap-2 pt-4">
                    <span className="font-display text-lg font-bold tabular-nums">
                      {formatMinor(fav.price_minor, fav.currency)}
                    </span>
                    {available ? (
                      <button
                        type="button"
                        aria-label={`Ajouter ${fav.title} au panier`}
                        onClick={() => add(fav)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground transition-transform hover:scale-105 active:scale-95"
                      >
                        <Plus className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                      </button>
                    ) : (
                      <Link href={href} className="text-xs font-semibold text-primary hover:underline">
                        Voir
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
