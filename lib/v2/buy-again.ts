import { useCart } from '@/stores/cart'
import { v2Catalog } from './client'
import { mainPhoto, smallPhoto } from './photos'
import type { ListingDetail, OrderItem } from './types'

/**
 * Puts the articles of an order back in the cart, at the prices of today. An order keeps the name of the
 * chosen option after the title, in brackets: that is how the option is found again.
 */
export async function buyAgain(items: OrderItem[]): Promise<{
  added: number
  missing: Array<{ title: string; reason: string }>
}> {
  let added = 0
  const missing: Array<{ title: string; reason: string }> = []
  for (const item of items) {
    const skip = (reason: string) => missing.push({ title: item.title_snapshot, reason })
    let listing: ListingDetail
    try {
      listing = await v2Catalog.getListing(item.listing_id)
    } catch {
      skip("n'est plus en vente")
      continue
    }
    const variants = listing.variants ?? []
    const variant = variants.find((v) => item.title_snapshot.endsWith(`(${v.label})`))
    if (variants.length > 0 && !variant) {
      skip("cette option n'existe plus")
      continue
    }
    const stock = variant?.stock_qty ?? listing.stock_qty
    if (listing.status !== 'active' || stock < 1) {
      skip(listing.status === 'active' ? 'est épuisé' : "n'est plus en vente")
      continue
    }
    const qty = Math.min(item.qty, stock)
    try {
      await useCart.getState().addItem(
        {
          listingId: listing.id,
          variantId: variant?.id,
          variantLabel: variant?.label,
          sellerId: listing.seller_id,
          sellerName: listing.seller.display_name,
          storeId: listing.store_id,
          title: listing.title,
          slug: listing.slug,
          thumbnail: smallPhoto(mainPhoto(listing.media)),
          currency: listing.currency,
          listPriceMinor: listing.price_minor,
          unitPriceMinor: listing.price_minor,
          stockQty: stock,
          listingStatus: listing.status,
        },
        qty,
      )
      added += 1
      if (qty < item.qty) skip(`il n'en reste que ${qty}`)
    } catch (err) {
      skip(err instanceof Error ? err.message : 'ajout impossible')
    }
  }
  return { added, missing }
}
