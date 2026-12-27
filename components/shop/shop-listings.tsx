'use client'

import { useState } from 'react'
import { Loader2 } from '@/components/icons'
import { toast } from 'sonner'
import { v2Catalog } from '@/lib/v2/client'
import type { ListingSummary } from '@/lib/v2/types'
import { Button } from '@/components/ui/button'
import { ProductCard } from './product-card'

export function ShopListings({
  sellerId,
  pageSize,
  initial,
  total,
}: {
  sellerId: string
  pageSize: number
  initial: ListingSummary[]
  total: number
}) {
  const [items, setItems] = useState(initial)
  const [offset, setOffset] = useState(initial.length)
  const [loading, setLoading] = useState(false)

  async function more() {
    setLoading(true)
    try {
      const page = await v2Catalog.searchListings({ seller_id: sellerId, sort: 'newest', limit: pageSize, offset })
      const found = page.items ?? []
      setItems((all) => [...all, ...found.filter((l) => !all.some((x) => x.id === l.id))])
      setOffset((n) => (found.length === 0 ? total : n + found.length))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Impossible de charger la suite.')
    } finally {
      setLoading(false)
    }
  }

  if (items.length === 0) {
    return <p className="mt-8 text-sm text-muted-foreground">Rien en vente pour le moment. Suivez la boutique pour être averti.</p>
  }
  return (
    <section aria-label="Articles en vente" className="mt-8">
      <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-8">
        {items.map((item) => (
          <ProductCard key={item.id} listing={item} />
        ))}
      </div>
      {offset < total && (
        <div className="mt-10 flex justify-center">
          <Button variant="secondary" className="rounded-full px-6" onClick={more} disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Voir plus d&apos;articles
          </Button>
        </div>
      )}
    </section>
  )
}
