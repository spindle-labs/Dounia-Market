import type { Metadata } from 'next'
import Link from 'next/link'
import { FavouriteListings } from '@/components/shop/favourite-listings'
import { FollowedShops } from '@/components/shop/followed-shops'
import { SearchAlerts } from '@/components/shop/search-alerts'
import { SignInFirst } from '@/components/shop/sign-in-first'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Mes favoris' }

const VIEWS = [
  { id: 'articles', label: 'Articles', href: '/favoris' },
  { id: 'boutiques', label: 'Boutiques suivies', href: '/favoris?vue=boutiques' },
  { id: 'alertes', label: 'Alertes', href: '/favoris?vue=alertes' },
] as const

interface PageProps {
  searchParams: Promise<{ vue?: string }>
}

export default async function FavorisPage({ searchParams }: PageProps) {
  const { vue } = await searchParams
  const view = VIEWS.find((v) => v.id === vue) ?? VIEWS[0]

  return (
    <div className="container-page py-7 md:py-10">
      <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">Mes favoris</h1>
      <nav aria-label="Favoris" className="no-scrollbar mt-5 flex gap-6 overflow-x-auto border-b border-foreground/8">
        {VIEWS.map((v) => (
          <Link
            key={v.id}
            href={v.href}
            replace
            aria-current={v.id === view.id ? 'page' : undefined}
            className={cn(
              '-mb-px flex min-h-11 shrink-0 items-center border-b-2 text-sm font-medium transition-colors',
              v.id === view.id
                ? 'border-accent text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {v.label}
          </Link>
        ))}
      </nav>
      <div className="mt-7">
        {view.id === 'articles' && <FavouriteListings />}
        {view.id === 'boutiques' && (
          <SignInFirst next={view.href}>
            <FollowedShops />
          </SignInFirst>
        )}
        {view.id === 'alertes' && (
          <SignInFirst next={view.href}>
            <SearchAlerts />
          </SignInFirst>
        )}
      </div>
    </div>
  )
}
