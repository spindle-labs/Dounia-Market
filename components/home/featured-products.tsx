'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRightIcon, PlusAddIcon, StorefrontAwningIcon } from '@/components/icons'
import type { ListingSummary } from '@/lib/v2/types'
import { ProductCard } from '@/components/shop/product-card'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type FeedFilter = 'all' | 'ndjamena' | 'moundou' | 'c2c' | 'b2c' | 'lots'

const FILTERS: Array<{ id: FeedFilter; label: string }> = [
  { id: 'all', label: 'Tout' },
  { id: 'ndjamena', label: "N'Djamena" },
  { id: 'moundou', label: 'Moundou' },
  { id: 'c2c', label: 'Particuliers' },
  { id: 'b2c', label: 'Boutiques' },
  { id: 'lots', label: 'Moins cher par lot' },
]

export function FeaturedProducts({ initialListings = [] }: { initialListings?: ListingSummary[] }) {
  const [activeFilter, setActiveFilter] = useState<FeedFilter>('all')

  const filtered = useMemo(() => {
    switch (activeFilter) {
      case 'ndjamena':
        return initialListings.filter((i) => i.city.toLowerCase().includes('djamena'))
      case 'moundou':
        return initialListings.filter((i) => i.city.toLowerCase().includes('moundou'))
      case 'c2c':
        return initialListings.filter((i) => i.listing_type === 'c2c')
      case 'b2c':
        return initialListings.filter((i) => i.listing_type === 'b2c')
      case 'lots':
        return initialListings.filter((i) => i.has_quantity_prices)
      default:
        return initialListings
    }
  }, [activeFilter, initialListings])

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="no-scrollbar flex min-w-0 items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
          {FILTERS.map((f) => {
            const active = activeFilter === f.id
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveFilter(f.id)}
                className={cn(
                  'shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                  active
                    ? 'bg-foreground text-background'
                    : 'bg-secondary text-foreground/80 hover:bg-[#E7E9E5] hover:text-foreground',
                )}
              >
                {f.label}
              </button>
            )
          })}
        </div>

        <Link
          href="/catalogue"
          className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-foreground/80 transition-colors hover:text-accent sm:text-[13px]"
        >
          Tout le catalogue
          <ArrowRightIcon size={14} aria-hidden="true" />
        </Link>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col gap-4 rounded-2xl bg-[#F6F7F5] p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-foreground shadow-xs">
              <StorefrontAwningIcon size={21} accent="var(--accent)" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-foreground sm:text-base">
                {activeFilter === 'all'
                  ? 'Aucune annonce publiée pour le moment'
                  : 'Aucune annonce pour ce filtre'}
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                {activeFilter === 'all'
                  ? 'Mettez votre premier article en vente gratuitement en moins d’une minute.'
                  : 'Essayez un autre filtre ou explorez tout le catalogue.'}
              </p>
            </div>
          </div>
          {activeFilter === 'all' ? (
            <Button asChild className="h-9 rounded-full bg-foreground px-4 text-xs font-medium text-background hover:bg-foreground/90">
              <Link href="/devenir-vendeur">
                <PlusAddIcon size={15} bold aria-hidden="true" />
                Déposer une annonce
              </Link>
            </Button>
          ) : (
            <Button
              variant="secondary"
              onClick={() => setActiveFilter('all')}
              className="h-9 rounded-full bg-white px-4 text-xs font-medium text-foreground shadow-xs hover:bg-white/80"
            >
              Afficher tout
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-8">
          {filtered.map((item) => (
            <ProductCard key={item.id} listing={item} />
          ))}
        </div>
      )}
    </div>
  )
}
