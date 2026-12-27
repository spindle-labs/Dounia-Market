'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  SearchX,
  StorefrontAwningIcon,
  type AppIcon,
} from '@/components/icons'
import { CATEGORY_META_BY_SLUG } from '@/components/shop/categories-meta'
import { CHAD_CITY_NAMES } from '@/lib/cities'
import { v2Catalog, v2Suggest } from '@/lib/v2/client'
import { useAuth } from '@/stores/auth'
import { formatMinor, parseMajorToMinor, SUPPORTED_CURRENCIES } from '@/lib/v2/money'
import type {
  Category,
  CurrencyCode,
  ListingCondition,
  ListingSort,
  ListingSummary,
  ListingType,
} from '@/lib/v2/types'
import { ProductCard } from '@/components/shop/product-card'
import { ProductCardSkeleton } from '@/components/shop/product-card-skeleton'
import { SearchAlertButton } from '@/components/shop/search-alert-button'
import type { SearchCriteria } from '@/lib/v2/search-alerts'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  Select as RadixSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 24

const CATEGORY_LABELS_FR: Record<string, string> = {
  electronics: 'Électronique',
  phones: 'Téléphones & Tablettes',
  fashion: 'Mode & Vêtements',
  home: 'Maison & Jardin',
  vehicles: 'Véhicules',
  beauty: 'Beauté & Santé',
  'baby-kids': 'Bébé & Enfants',
  sports: 'Sports & Loisirs',
  'food-grocery': 'Alimentation & Épicerie',
  services: 'Services',
}

const SORT_OPTIONS: Array<{ value: ListingSort; label: string }> = [
  { value: 'relevance', label: 'Pertinence' },
  { value: 'newest', label: 'Plus récents' },
  { value: 'price_asc', label: 'Prix croissant' },
  { value: 'price_desc', label: 'Prix décroissant' },
]

const CONDITION_OPTIONS: Array<{ value: 'all' | ListingCondition; label: string }> = [
  { value: 'all', label: 'Tous états' },
  { value: 'new', label: 'Neuf' },
  { value: 'like_new', label: 'Comme neuf' },
  { value: 'used', label: 'Occasion' },
  { value: 'for_parts', label: 'Pour pièces' },
]

const LISTING_TYPE_OPTIONS: Array<{ value: 'all' | ListingType; label: string }> = [
  { value: 'all', label: 'Tous vendeurs' },
  { value: 'c2c', label: 'Particuliers' },
  { value: 'b2c', label: 'Boutiques' },
]

function isValidSort(v: string | null): v is ListingSort {
  return SORT_OPTIONS.some((o) => o.value === v)
}

export default function CataloguePage() {
  return (
    <Suspense fallback={<CatalogueSkeleton />}>
      <CatalogueContent />
    </Suspense>
  )
}

function CatalogueContent() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const authStatus = useAuth((s) => s.status)

  const queryParam = searchParams.get('q') ?? ''
  const categoryParam = searchParams.get('cat') ?? searchParams.get('categorie') ?? 'all'
  const cityParam = searchParams.get('ville') ?? ''
  const conditionParam = (searchParams.get('etat') ?? 'all') as 'all' | ListingCondition
  const typeParam = (searchParams.get('type') ?? 'all') as 'all' | ListingType
  const currencyParam = (searchParams.get('devise') ?? 'all') as 'all' | CurrencyCode
  const minPriceParam = searchParams.get('min') ?? ''
  const maxPriceParam = searchParams.get('max') ?? ''
  const sortRaw = searchParams.get('tri')
  const sort: ListingSort = isValidSort(sortRaw) ? sortRaw : queryParam ? 'relevance' : 'newest'
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1)

  const [searchInput, setSearchInput] = useState(queryParam)
  const [minInput, setMinInput] = useState(minPriceParam)
  const [maxInput, setMaxInput] = useState(maxPriceParam)

  const [categories, setCategories] = useState<Category[]>([])
  const [categoriesLoaded, setCategoriesLoaded] = useState(false)
  const [listings, setListings] = useState<ListingSummary[]>([])
  const [total, setTotal] = useState(0)
  const [loadedRequestKey, setLoadedRequestKey] = useState<string | null>(null)
  const [error, setError] = useState(false)

  // Keep input fields in sync when URL query parameters change externally.
  // The address follows the search field with a delay. Copying it back while someone types would erase their last letters.
  const [prevQueryParam, setPrevQueryParam] = useState(queryParam)
  const [sentQueries, setSentQueries] = useState<string[]>([])
  if (prevQueryParam !== queryParam) {
    setPrevQueryParam(queryParam)
    const sent = sentQueries.indexOf(queryParam)
    if (sent === -1) setSearchInput(queryParam) // from elsewhere: header search, Back button
    setSentQueries(sent === -1 ? [] : sentQueries.slice(sent + 1))
  }
  const [prevMinParam, setPrevMinParam] = useState(minPriceParam)
  if (prevMinParam !== minPriceParam) {
    setPrevMinParam(minPriceParam)
    setMinInput(minPriceParam)
  }
  const [prevMaxParam, setPrevMaxParam] = useState(maxPriceParam)
  if (prevMaxParam !== maxPriceParam) {
    setPrevMaxParam(maxPriceParam)
    setMaxInput(maxPriceParam)
  }

  const setParams = useCallback(
    (updates: Record<string, string | null>, resetPage = true) => {
      const params = new URLSearchParams(searchParams.toString())
      params.delete('categorie')
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === '' || value === 'all') params.delete(key)
        else params.set(key, value)
      }
      if (resetPage) params.delete('page')
      const qs = params.toString()
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    },
    [router, pathname, searchParams],
  )

  // Debounce text search into URL.
  useEffect(() => {
    const handle = setTimeout(() => {
      if (searchInput.trim() !== queryParam) {
        setSentQueries((sent) => [...sent, searchInput.trim()])
        setParams({ q: searchInput.trim() || null })
      }
    }, 300)
    return () => clearTimeout(handle)
  }, [searchInput, queryParam, setParams])

  // A search is remembered once its results have been looked at, not for each letter typed.
  useEffect(() => {
    if (authStatus !== 'authenticated' || queryParam.length < 2 || queryParam.length > 100) return
    if (searchInput.trim() !== queryParam) return // still typing
    const handle = setTimeout(() => {
      v2Suggest.recordSearch(queryParam).catch(() => {
        // The results are on screen: there is nothing to tell.
      })
    }, 2500)
    return () => clearTimeout(handle)
  }, [authStatus, queryParam, searchInput])

  // Load categories once.
  useEffect(() => {
    let active = true
    v2Catalog
      .listCategories()
      .then((res) => {
        if (active) setCategories(res.items ?? [])
      })
      .catch(() => {
        // Categories are optional; search still runs.
      })
      .finally(() => {
        if (active) setCategoriesLoaded(true)
      })
    return () => {
      active = false
    }
  }, [])

  // Resolve category slug or id to UUID for backend query.
  const resolvedCategoryId =
    categoryParam === 'all'
      ? undefined
      : categories.find((c) => c.id === categoryParam || c.slug === categoryParam)?.id ??
        (/^[0-9a-f-]{36}$/i.test(categoryParam) ? categoryParam : undefined)

  const requestKey = [
    queryParam,
    categoryParam,
    resolvedCategoryId ?? '',
    categoriesLoaded ? '1' : '0',
    cityParam,
    conditionParam,
    typeParam,
    currencyParam,
    minPriceParam,
    maxPriceParam,
    sort,
    String(page),
  ].join('|')

  const waitingForCategories =
    categoryParam !== 'all' && !resolvedCategoryId && !categoriesLoaded
  const loading = waitingForCategories || loadedRequestKey !== requestKey

  useEffect(() => {
    // Wait for categories lookup before resolving a slug-based category filter.
    if (waitingForCategories) {
      return
    }

    let active = true

    const priceCurrency: CurrencyCode = currencyParam === 'all' ? 'XAF' : currencyParam
    let minMinor: number | undefined
    let maxMinor: number | undefined
    try {
      if (minPriceParam.trim()) minMinor = parseMajorToMinor(minPriceParam, priceCurrency)
    } catch {
      minMinor = undefined
    }
    try {
      if (maxPriceParam.trim()) maxMinor = parseMajorToMinor(maxPriceParam, priceCurrency)
    } catch {
      maxMinor = undefined
    }

    v2Catalog
      .searchListings({
        q: queryParam || undefined,
        category_id: resolvedCategoryId,
        city: cityParam || undefined,
        condition: conditionParam === 'all' ? undefined : conditionParam,
        listing_type: typeParam === 'all' ? undefined : typeParam,
        currency: currencyParam === 'all' ? undefined : currencyParam,
        min_price_minor: minMinor,
        max_price_minor: maxMinor,
        status: 'active',
        sort,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      })
      .then((res) => {
        if (!active) return
        setError(false)
        setListings(res.items ?? [])
        setTotal(res.total ?? 0)
      })
      .catch(() => {
        if (active) setError(true)
      })
      .finally(() => {
        if (active) setLoadedRequestKey(requestKey)
      })

    return () => {
      active = false
    }
  }, [
    requestKey,
    waitingForCategories,
    queryParam,
    resolvedCategoryId,
    cityParam,
    conditionParam,
    typeParam,
    currencyParam,
    minPriceParam,
    maxPriceParam,
    sort,
    page,
  ])

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const hasFilters = Boolean(
    queryParam ||
      categoryParam !== 'all' ||
      cityParam ||
      conditionParam !== 'all' ||
      typeParam !== 'all' ||
      currencyParam !== 'all' ||
      minPriceParam ||
      maxPriceParam,
  )

  const priceCurrency: CurrencyCode = currencyParam === 'all' ? 'XAF' : currencyParam
  const inMinor = (text: string): number | undefined => {
    try {
      return text.trim() ? parseMajorToMinor(text, priceCurrency) : undefined
    } catch {
      return undefined // The search leaves out an amount it cannot read, and so does the alert.
    }
  }
  const category = categories.find((c) => c.id === categoryParam || c.slug === categoryParam)
  const criteria: SearchCriteria = {
    q: queryParam || undefined,
    category: category?.slug,
    city: cityParam || undefined,
    condition: conditionParam === 'all' ? undefined : conditionParam,
    listing_type: typeParam === 'all' ? undefined : typeParam,
    currency: currencyParam === 'all' ? undefined : currencyParam,
    min_price_minor: inMinor(minPriceParam),
    max_price_minor: inMinor(maxPriceParam),
  }
  const searchName =
    [
      queryParam,
      category && (CATEGORY_LABELS_FR[category.slug] ?? category.name),
      cityParam,
      conditionParam !== 'all' && CONDITION_OPTIONS.find((o) => o.value === conditionParam)?.label,
      typeParam !== 'all' && LISTING_TYPE_OPTIONS.find((o) => o.value === typeParam)?.label,
      criteria.min_price_minor && `dès ${formatMinor(criteria.min_price_minor, priceCurrency)}`,
      criteria.max_price_minor && `jusqu'à ${formatMinor(criteria.max_price_minor, priceCurrency)}`,
    ]
      .filter(Boolean)
      .join(', ') || 'Nouvelles annonces'

  function applyFacetForm(e: React.FormEvent) {
    e.preventDefault()
    if (searchInput.trim() !== queryParam) setSentQueries((sent) => [...sent, searchInput.trim()])
    setParams({
      q: searchInput.trim() || null,
      min: minInput.trim() || null,
      max: maxInput.trim() || null,
    })
  }

  function resetAll() {
    setSearchInput('')
    setMinInput('')
    setMaxInput('')
    router.replace(pathname, { scroll: false })
  }

  return (
    <div className="container-page py-7 md:py-10">
      <header className="max-w-2xl">
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">
          Catalogue
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Parcourez les annonces par ville, catégorie, état et budget.
        </p>
      </header>

      <div className="mt-6 space-y-4">
        <form onSubmit={applyFacetForm} className="space-y-3">
          <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search
                size={17}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Rechercher un article, une marque..."
                aria-label="Rechercher un produit"
                className="h-11 rounded-full border-0 bg-secondary pl-11 pr-4 shadow-none focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-accent/25"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <RadixSelect
                value={sort}
                onValueChange={(v) => setParams({ tri: v })}
              >
                <SelectTrigger className="data-[size=default]:h-11 w-[170px] rounded-full border-0 bg-secondary px-4 shadow-none" aria-label="Trier les annonces">
                  <ArrowUpDown size={15} className="text-muted-foreground" aria-hidden="true" />
                  <SelectValue placeholder="Trier" />
                </SelectTrigger>
                <SelectContent>
                  {SORT_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </RadixSelect>

              <Button type="submit" className="h-11 rounded-full bg-foreground px-5 text-sm font-medium text-background hover:bg-foreground/90">
                Filtrer
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-6">
            <RadixSelect value={cityParam || 'all'} onValueChange={(v) => setParams({ ville: v })}>
              <SelectTrigger className="data-[size=default]:h-10 w-full rounded-full border-0 bg-secondary px-4 shadow-none" aria-label="Filtrer par ville">
                <SelectValue placeholder="Ville" />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                <SelectItem value="all">Toutes les villes</SelectItem>
                {cityParam && !CHAD_CITY_NAMES.includes(cityParam) && (
                  <SelectItem value={cityParam}>{cityParam}</SelectItem>
                )}
                {CHAD_CITY_NAMES.map((city) => (
                  <SelectItem key={city} value={city}>
                    {city}
                  </SelectItem>
                ))}
              </SelectContent>
            </RadixSelect>

            <RadixSelect
              value={conditionParam}
              onValueChange={(v) => setParams({ etat: v })}
            >
              <SelectTrigger className="data-[size=default]:h-10 w-full rounded-full border-0 bg-secondary px-4 shadow-none" aria-label="Filtrer par état">
                <SelectValue placeholder="État" />
              </SelectTrigger>
              <SelectContent>
                {CONDITION_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </RadixSelect>

            <RadixSelect
              value={typeParam}
              onValueChange={(v) => setParams({ type: v })}
            >
              <SelectTrigger className="data-[size=default]:h-10 w-full rounded-full border-0 bg-secondary px-4 shadow-none" aria-label="Filtrer par type de vendeur">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                {LISTING_TYPE_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </RadixSelect>

            <RadixSelect
              value={currencyParam}
              onValueChange={(v) => setParams({ devise: v })}
            >
              <SelectTrigger className="data-[size=default]:h-10 w-full rounded-full border-0 bg-secondary px-4 shadow-none" aria-label="Filtrer par devise">
                <SelectValue placeholder="Devise" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes devises</SelectItem>
                {SUPPORTED_CURRENCIES.map((code) => (
                  <SelectItem key={code} value={code}>
                    {code}
                  </SelectItem>
                ))}
              </SelectContent>
            </RadixSelect>

            <Input
              inputMode="decimal"
              value={minInput}
              onChange={(e) => setMinInput(e.target.value)}
              placeholder="Prix min"
              aria-label="Prix minimum"
              className="h-10 rounded-full border-0 bg-secondary px-4 shadow-none focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-accent/25"
            />

            <Input
              inputMode="decimal"
              value={maxInput}
              onChange={(e) => setMaxInput(e.target.value)}
              placeholder="Prix max"
              aria-label="Prix maximum"
              className="h-10 rounded-full border-0 bg-secondary px-4 shadow-none focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-accent/25"
            />
          </div>
        </form>

        {categories.length > 0 && (
          <div className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <CategoryChip
              label="Tout"
              active={categoryParam === 'all'}
              onClick={() => setParams({ cat: null })}
            />
            {categories.map((cat) => {
              const meta = CATEGORY_META_BY_SLUG[cat.slug]
              return (
                <CategoryChip
                  key={cat.id}
                  label={CATEGORY_LABELS_FR[cat.slug] ?? cat.name}
                  icon={meta?.icon}
                  active={categoryParam === cat.slug || categoryParam === cat.id}
                  onClick={() => setParams({ cat: cat.slug })}
                />
              )
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          {!loading && !error && (
            <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
              {total} annonce{total > 1 ? 's' : ''}
            </p>
          )}
          {hasFilters && (
            <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
              {!loading && !error && <SearchAlertButton name={searchName} criteria={criteria} />}
              <Button variant="ghost" size="sm" onClick={resetAll} className="gap-1.5 text-xs">
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Réinitialiser
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="mt-8">
        {loading ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-20 text-center shadow-soft">
            <h2 className="font-display text-xl font-bold tracking-tight">Chargement impossible</h2>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              Une erreur est survenue lors de la recherche. Vérifiez votre connexion et réessayez.
            </p>
            <Button className="mt-6" onClick={() => location.reload()}>
              Réessayer
            </Button>
          </div>
        ) : listings.length === 0 ? (
          hasFilters ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-20 text-center shadow-soft">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary/60 text-muted-foreground">
                <SearchX className="h-7 w-7" strokeWidth={1.5} aria-hidden="true" />
              </div>
              <h2 className="mt-5 font-display text-xl font-bold tracking-tight">
                Aucune annonce trouvée
              </h2>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Élargissez vos filtres, ou demandez à être averti dès qu'une annonce arrive.
              </p>
              <Button variant="outline" className="mt-6" onClick={resetAll}>
                Réinitialiser les filtres
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-5 rounded-2xl bg-[#f6f7f5] p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex max-w-xl items-start gap-4">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-foreground shadow-xs">
                  <StorefrontAwningIcon size={22} accent="var(--accent)" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-base font-semibold tracking-[-0.015em] text-foreground">
                    Aucune annonce publiée pour le moment
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    Soyez le premier à publier un article sur Dounia Market et touchez directement les acheteurs au Tchad.
                  </p>
                </div>
              </div>
              <Button asChild className="h-9 shrink-0 rounded-full bg-foreground px-4 text-sm font-medium text-background hover:bg-foreground/90">
                <Link href="/devenir-vendeur">Déposer une annonce</Link>
              </Button>
            </div>
          )
        ) : (
          <>
            <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-8">
              {listings.map((item) => (
                <ProductCard key={item.id} listing={item} />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setParams({ page: String(page - 1) }, false)}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Précédent
                </Button>
                <span className="text-sm text-muted-foreground tabular-nums">
                  Page {page} sur {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setParams({ page: String(page + 1) }, false)}
                >
                  Suivant
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function CatalogueSkeleton() {
  return (
    <div className="container-page py-10 md:py-14">
      <div className="h-10 w-72 animate-pulse rounded-lg bg-secondary/60" />
      <div className="mt-8 h-11 w-full max-w-md animate-pulse rounded-lg bg-secondary/60" />
      <div className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
        {Array.from({ length: 8 }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    </div>
  )
}

function CategoryChip({
  label,
  icon: Icon,
  active,
  onClick,
}: {
  label: string
  icon?: AppIcon
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-[13px]',
        active
          ? 'bg-foreground text-background'
          : 'bg-secondary text-foreground/80 hover:bg-[#e7e9e5] hover:text-foreground',
      )}
    >
      {Icon && (
        <Icon
          size={15}
          accent={active ? 'currentColor' : 'var(--accent)'}
          aria-hidden="true"
        />
      )}
      {label}
    </button>
  )
}
