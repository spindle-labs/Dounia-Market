import type { Metadata } from 'next'
import Link from 'next/link'
import { ProductCard } from '@/components/shop/product-card'
import { Button } from '@/components/ui/button'
import { fetchPromotions } from '@/lib/v2/promotions'

export const revalidate = 60

export const metadata: Metadata = {
  title: 'Promotions',
  description: "Les articles à prix réduit au Tchad. Le prix barré est celui demandé depuis au moins 7 jours.",
}

export default async function PromotionsPage() {
  const { items } = await fetchPromotions(100)
  return (
    <div className="container-page py-7 md:py-10">
      <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">Promotions</h1>
      <p className="mt-1 max-w-[65ch] text-sm text-muted-foreground">
        Le prix barré est celui que le vendeur demandait depuis au moins 7 jours.
      </p>
      {items.length === 0 ? (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#f6f7f5] p-6">
          <p className="text-sm text-muted-foreground">Aucune promotion en ce moment.</p>
          <Button asChild className="rounded-full">
            <Link href="/catalogue">Voir le catalogue</Link>
          </Button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-8">
          {items.map((item) => (
            <ProductCard key={item.id} listing={item} />
          ))}
        </div>
      )}
    </div>
  )
}
