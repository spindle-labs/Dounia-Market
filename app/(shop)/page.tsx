import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowRightIcon,
  KeyEscrowIcon,
  PasswordPinIcon,
  PriceTagIcon,
} from '@/components/icons'
import { FeaturedProducts } from '@/components/home/featured-products'
import { PersonalListings } from '@/components/home/personal-listings'
import { ProductCard } from '@/components/shop/product-card'
import { CATEGORY_META_BY_SLUG, DEFAULT_CATEGORIES, type CategoryMeta } from '@/components/shop/categories-meta'
import { fetchPromotions } from '@/lib/v2/promotions'
import { buildUpstreamV2Url } from '@/lib/v2/server'
import type { Category, ListCategoriesOutputBody, ListingPage, ListingSummary } from '@/lib/v2/types'

export const revalidate = 60

export const metadata: Metadata = {
  description:
    "Achetez et vendez à N'Djamena, Moundou, Sarh ou Abéché. Commandez au prix affiché, et le vendeur est payé quand vous avez reçu l'article.",
}

const PROTECTION_ITEMS = [
  {
    icon: KeyEscrowIcon,
    title: "Nous gardons l'argent",
    desc: "Si vous payez d'avance, le vendeur attend que vous ayez reçu l'article.",
  },
  {
    icon: PasswordPinIcon,
    title: 'Vous vérifiez, puis vous validez',
    desc: "Donnez votre code PIN seulement si l'article vous convient.",
  },
  {
    icon: PriceTagIcon,
    title: 'Le prix est affiché',
    desc: "Choisissez la quantité et commandez. Pas besoin d'écrire au vendeur.",
  },
]

const DEFAULT_ORDER = new Map(DEFAULT_CATEGORIES.map((c, idx) => [c.slug, idx]))

async function fetchLiveCategories(): Promise<CategoryMeta[]> {
  try {
    const res = await fetch(buildUpstreamV2Url('categories'), {
      next: { revalidate: 300 },
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) return DEFAULT_CATEGORIES
    const data = (await res.json()) as ListCategoriesOutputBody
    const active = (data.items ?? []).filter((c: Category) => c.is_active && c.slug)
    if (active.length === 0) return DEFAULT_CATEGORIES
    const mapped = active.map((c) => {
      const meta = CATEGORY_META_BY_SLUG[c.slug]
      if (meta) return meta
      return {
        slug: c.slug,
        label: c.name,
        shortLabel: c.name,
        subtitle: 'Annonces',
        icon: DEFAULT_CATEGORIES[0].icon,
      }
    })
    return mapped.sort(
      (a, b) => (DEFAULT_ORDER.get(a.slug) ?? 999) - (DEFAULT_ORDER.get(b.slug) ?? 999),
    )
  } catch {
    return DEFAULT_CATEGORIES
  }
}

async function fetchInitialListings(): Promise<ListingSummary[]> {
  try {
    const res = await fetch(
      buildUpstreamV2Url('listings', '?status=active&sort=newest&limit=12&offset=0'),
      {
        next: { revalidate: 60 },
        headers: { Accept: 'application/json' },
      },
    )
    if (!res.ok) return []
    const page = (await res.json()) as ListingPage
    return page.items ?? []
  } catch {
    return []
  }
}

export default async function HomePage() {
  const [categories, initialListings, promotions] = await Promise.all([
    fetchLiveCategories(),
    fetchInitialListings(),
    fetchPromotions(4),
  ])

  return (
    <div className="container-page flex flex-col gap-6 py-5 md:gap-8 md:py-6">
      {/* Airy borderless category strip using @pictarel/react two-tone squircles */}
      <nav aria-label="Catégories" className="no-scrollbar -mx-4 flex items-start gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-10 lg:gap-2 lg:overflow-visible">
        {categories.map((cat) => {
          const Icon = cat.icon
          return (
            <Link
              key={cat.slug}
              href={`/catalogue?cat=${encodeURIComponent(cat.slug)}`}
              className="group flex w-[74px] shrink-0 flex-col items-center gap-2 lg:w-auto"
            >
              <span className="flex h-13 w-13 items-center justify-center rounded-2xl bg-secondary text-foreground transition-all duration-200 group-hover:-translate-y-0.5 group-hover:bg-accent/10">
                <Icon size={23} accent="var(--accent)" aria-hidden="true" />
              </span>
              <span className="w-full truncate text-center text-xs font-medium text-foreground/85 transition-colors group-hover:text-foreground">
                {cat.shortLabel}
              </span>
            </Link>
          )
        })}
      </nav>

      {/* Single compact high-contrast deep-forest anchor (zero AI images) */}
      <section className="flex flex-col gap-3.5 rounded-2xl bg-[#0f2921] px-4 py-4 text-white sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-8 sm:py-6">
        <div className="min-w-0 max-w-2xl">
          <h1 className="text-lg font-semibold leading-tight tracking-[-0.02em] text-white sm:text-[26px]">
            Achetez et vendez librement au Tchad
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-white/75 sm:mt-1.5 sm:text-sm">
            Commandez au prix affiché. Le vendeur est payé quand vous avez reçu l&apos;article.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <Link
            href="/devenir-vendeur"
            className="inline-flex h-9 items-center justify-center rounded-full bg-white px-4 text-xs font-semibold text-[#0f2921] transition-colors hover:bg-white/90 active:scale-[0.98] sm:h-10 sm:px-5 sm:text-sm"
          >
            Vendre un article
          </Link>
          <Link
            href="/comment-ca-marche"
            className="inline-flex h-9 items-center justify-center rounded-full bg-white/12 px-3.5 text-xs font-medium text-white transition-colors hover:bg-white/20 sm:h-10 sm:px-4 sm:text-sm"
          >
            Comment ça marche
          </Link>
        </div>
      </section>

      {promotions.items.length > 0 && (
        <section aria-labelledby="promotions-heading" className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="promotions-heading" className="text-lg font-semibold tracking-[-0.02em] text-foreground sm:text-xl">
              Promotions
            </h2>
            {promotions.total > promotions.items.length && (
              <Link
                href="/promotions"
                className="inline-flex items-center gap-1 text-xs font-medium text-foreground/80 transition-colors hover:text-accent sm:text-[13px]"
              >
                Voir les {promotions.total}
                <ArrowRightIcon size={14} aria-hidden="true" />
              </Link>
            )}
          </div>
          <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-8">
            {promotions.items.map((item) => (
              <ProductCard key={item.id} listing={item} />
            ))}
          </div>
        </section>
      )}

      {/* Live SSR-rendered photo-first listings feed */}
      <section aria-labelledby="recent-listings-heading" className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="recent-listings-heading" className="text-lg font-semibold tracking-[-0.02em] text-foreground sm:text-xl">
            À découvrir maintenant
          </h2>
          {initialListings.length > 0 && (
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {initialListings.length} annonces actives
            </span>
          )}
        </div>
        <FeaturedProducts initialListings={initialListings} />
      </section>

      <PersonalListings />

      {/* Airy borderless tonal protection band */}
      <section aria-label="Protection des transactions" className="rounded-2xl bg-[#f6f7f5] px-6 py-6 sm:px-8 sm:py-7">
        <div className="grid gap-6 md:grid-cols-3 md:gap-8">
          {PROTECTION_ITEMS.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="flex items-start gap-3.5">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-foreground shadow-xs">
                <Icon size={20} accent="var(--accent)" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-foreground">{title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-[13px]">{desc}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-foreground/8 pt-4 text-xs text-muted-foreground">
          <span>Un problème avec une commande ? Notre équipe tranche.</span>
          <Link
            href="/comment-ca-marche"
            className="inline-flex items-center gap-1 font-medium text-foreground transition-colors hover:text-accent"
          >
            Comment ça marche
            <ArrowRightIcon size={13} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  )
}
