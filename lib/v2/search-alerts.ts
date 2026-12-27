import { getCurrencyScale } from './money'
import type { CurrencyCode, SavedSearch } from './types'

/** What a saved search remembers. The server reads the same names to find new listings. */
export interface SearchCriteria {
  q?: string
  /** The slug of the category. */
  category?: string
  city?: string
  condition?: string
  listing_type?: string
  currency?: string
  min_price_minor?: number
  max_price_minor?: number
}

const PARAMS: Array<[keyof SearchCriteria, string]> = [
  ['q', 'q'],
  ['category', 'cat'],
  ['city', 'ville'],
  ['condition', 'etat'],
  ['listing_type', 'type'],
  ['currency', 'devise'],
]

/** The catalogue page with these criteria, the latest listings first. */
export function searchHref(criteria: SearchCriteria): string {
  const params = new URLSearchParams({ tri: 'newest' })
  for (const [name, param] of PARAMS) {
    const value = criteria[name]
    if (value) params.set(param, String(value))
  }
  const unit = 10 ** getCurrencyScale((criteria.currency as CurrencyCode) || 'XAF')
  if (criteria.min_price_minor) params.set('min', String(criteria.min_price_minor / unit))
  if (criteria.max_price_minor) params.set('max', String(criteria.max_price_minor / unit))
  return `/catalogue?${params}`
}

/** Whether a saved search is this one, whatever its name. */
export function sameSearch(saved: SavedSearch, criteria: SearchCriteria): boolean {
  const names = [...PARAMS.map(([name]) => name), 'min_price_minor', 'max_price_minor'] as const
  const params = saved.query_params as SearchCriteria
  return names.every((name) => (params[name] || undefined) === (criteria[name as keyof SearchCriteria] || undefined))
}
