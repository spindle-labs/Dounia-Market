import { cache } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { buildUpstreamV2Url } from '@/lib/v2/server'
import type { DeliveryRate, ListingDetail, ListingQuestion, ListingSummary } from '@/lib/v2/types'
import { ProductGallery } from '@/components/shop/product-gallery'
import { BuyBox } from '@/components/shop/buy-box'
import { ListingQuestions } from '@/components/shop/listing-questions'
import { ProductCard } from '@/components/shop/product-card'
import { RecordView } from '@/components/shop/record-view'
import { categoryLabel } from '@/components/shop/categories-meta'
import { getConditionLabel } from '@/components/shop/v2-labels'
import { listingUrl, previewUrl, sharedPrice } from '@/lib/share'

interface PageProps {
  params: Promise<{ slug: string }>
}

/** Null only when the listing does not exist. Any other failure is an error: a 404 would tell search engines to drop the page. */
const fetchListingSSR = cache(async (slug: string): Promise<ListingDetail | null> => {
  const res = await fetch(buildUpstreamV2Url(`listings/${encodeURIComponent(slug)}`), {
    cache: 'no-store',
    signal: AbortSignal.timeout(8_000),
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`listing ${slug}: the API answered ${res.status}`)
  return (await res.json()) as ListingDetail
})

/** Prices by city are extra information: the page still works without them, the checkout has the exact price. */
async function fetchDeliveryRatesSSR(storeId: string): Promise<DeliveryRate[]> {
  try {
    const res = await fetch(
      buildUpstreamV2Url(`stores/${encodeURIComponent(storeId)}/delivery-rates`),
      { cache: 'no-store', signal: AbortSignal.timeout(4_000) },
    )
    if (!res.ok) return []
    return ((await res.json()) as { rates: DeliveryRate[] | null }).rates ?? []
  } catch {
    return []
  }
}

async function fetchQuestionsSSR(listingId: string): Promise<{ questions: ListingQuestion[]; total: number }> {
  try {
    const res = await fetch(buildUpstreamV2Url(`listings/${encodeURIComponent(listingId)}/questions`), {
      cache: 'no-store',
      signal: AbortSignal.timeout(4_000),
    })
    if (!res.ok) return { questions: [], total: 0 }
    const page = (await res.json()) as { questions: ListingQuestion[] | null; total: number }
    return { questions: page.questions ?? [], total: page.total }
  } catch {
    return { questions: [], total: 0 } // The article can be bought without them.
  }
}

async function fetchSimilarSSR(listingId: string): Promise<ListingSummary[]> {
  try {
    const res = await fetch(buildUpstreamV2Url(`listings/${encodeURIComponent(listingId)}/similar`, '?limit=4'), {
      cache: 'no-store',
      signal: AbortSignal.timeout(4_000),
    })
    if (!res.ok) return []
    return ((await res.json()) as { items: ListingSummary[] | null }).items ?? []
  } catch {
    return [] // The page is complete without them.
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const listing = await fetchListingSSR(slug)
  if (!listing) {
    return { title: 'Annonce introuvable' }
  }
  const description =
    listing.description?.slice(0, 160) ||
    `Achetez ${listing.title} sur Dounia Market (${listing.city}).`
  const photo = previewUrl(
    listing.media?.find((m) => m.is_primary)?.public_url || listing.media?.[0]?.public_url,
  )
  const url = listingUrl(listing.slug)

  return {
    title: listing.title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      locale: 'fr_FR',
      siteName: 'Dounia Market',
      url,
      title: `${listing.title}, ${sharedPrice(listing)}`,
      description: `${getConditionLabel(listing.condition)}, à ${listing.city}. ${listing.description ?? ''}`
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 160),
      images: photo ? [{ url: photo, type: 'image/jpeg', width: 1200, height: 630, alt: listing.title }] : ['/og-default.png'],
    },
  }
}

export default async function ProductPage({ params }: PageProps) {
  const { slug } = await params
  const listing = await fetchListingSSR(slug)
  if (!listing) notFound()

  const images = (listing.media ?? [])
    .slice()
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)
    .map((m) => m.public_url)
    .filter(Boolean)

  const [similar, deliveryRates, questions] = await Promise.all([
    fetchSimilarSSR(listing.id),
    fetchDeliveryRatesSSR(listing.store_id),
    fetchQuestionsSSR(listing.id),
  ])

  return (
    <div className="container-page py-6 md:py-10">
      <RecordView listingId={listing.id} />
      <nav className="text-xs text-muted-foreground sm:text-sm">
        <Link href="/catalogue" className="hover:text-foreground">
          Catalogue
        </Link>
        {listing.category && (
          <>
            <span className="px-2">/</span>
            <Link
              href={`/categories/${encodeURIComponent(listing.category.slug)}`}
              className="hover:text-foreground"
            >
              {categoryLabel(listing.category)}
            </Link>
          </>
        )}
      </nav>

      <div className="mt-5 grid gap-8 lg:grid-cols-2 lg:gap-12">
        <ProductGallery images={images} title={listing.title} />
        <BuyBox listing={listing} questionCount={questions.total} deliveryRates={deliveryRates} />
      </div>

      {listing.description && (
        <section className="mt-10 max-w-3xl">
          <h2 className="text-lg font-semibold tracking-[-0.02em] text-foreground">Description</h2>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
            {listing.description}
          </p>
        </section>
      )}

      <ListingQuestions
        listingId={listing.id}
        sellerId={listing.seller_id}
        onSale={listing.status === 'active'}
        initial={questions}
      />

      {similar.length > 0 && (
        <section className="mt-14">
          <h2 className="text-xl font-semibold tracking-[-0.02em] text-foreground">Annonces similaires</h2>
          <div className="mt-5 grid grid-cols-2 gap-x-3.5 gap-y-6 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-8">
            {similar.map((item) => (
              <ProductCard key={item.id} listing={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
