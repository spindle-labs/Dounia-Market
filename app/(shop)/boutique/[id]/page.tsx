import { cache } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { buildUpstreamV2Url } from '@/lib/v2/server'
import { shopName } from '@/lib/v2/shop-name'
import type { ListingPage, PublicReviewsPage, PublicSellerProfile } from '@/lib/v2/types'
import { ShopListings } from '@/components/shop/shop-listings'
import { ShopHeader } from '@/components/shop/shop-header'
import { Star } from '@/components/icons'
import { formatDateFr } from '@/components/shop/v2-labels'

const PAGE = 24

const read = async <T,>(path: string, query = ''): Promise<T | null> => {
  const res = await fetch(buildUpstreamV2Url(path, query), { cache: 'no-store', signal: AbortSignal.timeout(8_000) })
  if (res.status === 404 || res.status === 422) return null
  if (!res.ok) throw new Error(`${path}: the API answered ${res.status}`)
  return (await res.json()) as T
}

const readSeller = cache((id: string) => read<PublicSellerProfile>(`sellers/${encodeURIComponent(id)}`))

interface PageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const seller = await readSeller((await params).id)
  if (!seller) return { title: 'Boutique introuvable' }
  return {
    title: shopName(seller),
    description: seller.bio?.slice(0, 160) || `Les articles de ${shopName(seller)} sur Dounia Market.`,
  }
}

export default async function ShopPage({ params }: PageProps) {
  const { id } = await params
  const seller = await readSeller(id)
  if (!seller) notFound()
  const [listings, reviews] = await Promise.all([
    read<ListingPage>('listings', `?seller_id=${encodeURIComponent(id)}&sort=newest&limit=${PAGE}`),
    // The shop is complete without its reviews.
    read<PublicReviewsPage>(`users/${encodeURIComponent(id)}/reviews`, '?role=buyer_to_seller&limit=6').catch(() => null),
  ])

  return (
    <div className="container-page py-7 md:py-10">
      <ShopHeader seller={seller} name={shopName(seller)} listingCount={listings?.total ?? 0} />
      <ShopListings sellerId={id} pageSize={PAGE} initial={listings?.items ?? []} total={listings?.total ?? 0} />
      {Boolean(reviews?.reviews?.length) && (
        <section aria-labelledby="reviews-heading" className="mt-14 max-w-3xl">
          <h2 id="reviews-heading" className="text-xl font-semibold tracking-[-0.02em]">
            Avis des acheteurs
          </h2>
          <ul className="mt-4 divide-y divide-foreground/8 border-y border-foreground/8">
            {reviews!.reviews!.map((r) => (
              <li key={r.id} className="py-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex gap-0.5" role="img" aria-label={`${r.rating} sur 5`}>
                    {Array.from({ length: r.rating }).map((_, i) => (
                      <Star key={i} size={14} color="var(--accent)" fill="var(--accent)" aria-hidden="true" />
                    ))}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">{formatDateFr(r.created_at)}</span>
                </div>
                {r.comment && <p className="mt-1.5 text-sm text-foreground/90">{r.comment}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
