import type { Listing, QuantityPrice } from './types'

/** What one item costs for this quantity. The server applies the same rule to the order. */
export function unitPriceFor(price: number, tiers: QuantityPrice[] | null | undefined, qty: number): number {
  return (tiers ?? []).reduce((best, t) => (qty >= t.min_qty ? Math.min(best, t.price_minor) : best), price)
}

/** The whole percentage taken off the full price, or null without a promotion. */
export function reduction(listing: Pick<Listing, 'price_minor' | 'regular_price_minor'>): number | null {
  const full = listing.regular_price_minor
  return full && full > listing.price_minor ? Math.floor(((full - listing.price_minor) * 100) / full) : null
}

/** "lundi 4 janvier à 18 h 30", in the time of Chad. */
export function promotionEnd(endsAt: string): string {
  const d = new Date(endsAt)
  const day = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Ndjamena' })
  const [h, m] = d
    .toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Africa/Ndjamena' })
    .split(':')
  return `${day} à ${Number(h)} h${m === '00' ? '' : ` ${m}`}`
}
