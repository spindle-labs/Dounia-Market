import { buildUpstreamV2Url } from './server'
import type { ListingPage, ListingSummary } from './types'

/** The listings in promotion, the biggest reduction first. Empty when they cannot be read. */
export async function fetchPromotions(limit: number): Promise<{ items: ListingSummary[]; total: number }> {
  try {
    const res = await fetch(buildUpstreamV2Url('promotions', `?limit=${limit}`), {
      next: { revalidate: 60 },
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(4_000),
    })
    if (!res.ok) return { items: [], total: 0 }
    const page = (await res.json()) as ListingPage
    return { items: page.items ?? [], total: page.total }
  } catch {
    return { items: [], total: 0 }
  }
}
