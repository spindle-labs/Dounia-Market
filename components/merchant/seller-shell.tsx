'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  CommentAddIcon,
  LayoutDashboard,
  Package,
  ShoppingBag,
  Wallet,
  ShieldCheck,
  ExternalLink,
  LogOut,
  Menu,
  X,
  Loader2,
  ArrowRight,
} from '@/components/icons'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useAuth } from '@/stores/auth'
import { v2Sellers } from '@/lib/v2/client'
import { BrandMark } from '@/components/shop/brand-mark'
import { NotificationsCenter } from '@/components/shop/notifications-center'
import { Button } from '@/components/ui/button'
import { CityField } from '@/components/ui/city-field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getErrorMessage, getInitials } from '@/components/merchant/merchant-kit'
import { getSellerLevelLabel } from '@/components/shop/v2-labels'

const NAV_ITEMS = [
  { href: '/vendeur', label: "Vue d'ensemble", icon: LayoutDashboard, exact: true },
  { href: '/vendeur/produits', label: 'Mes annonces', icon: Package },
  { href: '/vendeur/commandes', label: 'Commandes', icon: ShoppingBag },
  { href: '/vendeur/questions', label: 'Questions', icon: CommentAddIcon },
  { href: '/vendeur/finances', label: 'Portefeuille', icon: Wallet },
  { href: '/vendeur/parametres', label: 'Ma boutique', icon: ShieldCheck },
]

export function SellerShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [openPath, setOpenPath] = useState<string | null>(null)
  const open = openPath === pathname

  const user = useAuth((s) => s.user)
  const seller = useAuth((s) => s.seller)
  const status = useAuth((s) => s.status)
  const isSeller = useAuth((s) => s.isSeller)()
  const isAdmin = useAuth((s) => s.isAdmin)()
  const primaryRole = useAuth((s) => s.primaryRole)()
  const checkSession = useAuth((s) => s.checkSession)
  const logout = useAuth((s) => s.logout)

  const [storeName, setStoreName] = useState('')
  const [city, setCity] = useState("N'Djamena")
  const [activating, setActivating] = useState(false)

  useEffect(() => {
    if (status === 'guest') {
      const next = encodeURIComponent(pathname || '/vendeur')
      router.replace(`/auth/login?next=${next}`)
    }
  }, [status, pathname, router])

  const canAccess = isSeller || isAdmin

  const handleActivateSeller = async (e: React.FormEvent) => {
    e.preventDefault()
    setActivating(true)
    try {
      await v2Sellers.activate({
        store_name: storeName.trim() || undefined,
        city: city.trim() || undefined,
        country_code: 'TD',
      })
      await checkSession(true)
      toast.success('Votre espace vendeur est ouvert.')
    } catch (err) {
      toast.error(getErrorMessage(err, "Impossible d'activer votre compte vendeur."))
    } finally {
      setActivating(false)
    }
  }

  if (status === 'idle' || status === 'loading') {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-background text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-accent" />
        Chargement de l'espace vendeur...
      </div>
    )
  }

  if (status === 'guest') return null

  if (!canAccess) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#F6F7F5] p-4 dark:bg-background">
        <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 sm:p-8">
          <div className="mb-6">
            <BrandMark />
          </div>
          <div>
            <h1 className="font-sans text-xl font-semibold tracking-tight text-foreground">
              Activer mon espace vendeur
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              C'est immédiat et gratuit. Vous pourrez publier tout de suite.
            </p>
          </div>

          <form onSubmit={handleActivateSeller} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="activate-store-name">Nom de votre boutique personnelle (optionnel)</Label>
              <Input
                id="activate-store-name"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder={
                  user?.display_name ? `Boutique de ${user.display_name}` : 'Ex : Sahel Tech'
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="activate-city">Ville principale</Label>
              <CityField
                id="activate-city"
                value={city}
                onChange={(city) => setCity(city)}
              />
            </div>

            <Button type="submit" disabled={activating} className="w-full gap-2">
              {activating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Activation en cours...
                </>
              ) : (
                <>
                  Ouvrir mon espace
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </Button>
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
            <Link href="/devenir-vendeur" className="font-medium text-foreground hover:text-accent">
              Comment devenir vendeur vérifié
            </Link>
            <Link href="/" className="hover:text-foreground">
              Retour à la boutique
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const isActive = (item: { href: string; exact?: boolean }) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href)

  const roleLabel =
    primaryRole === 'super_admin'
      ? 'Direction'
      : primaryRole === 'admin'
        ? 'Administrateur'
        : seller
          ? getSellerLevelLabel(seller.profile.tier)
          : 'Vendeur'

  const Sidebar = (
    <div className="flex h-full flex-col bg-[#0F2921] text-white">
      <div className="flex h-[68px] items-center justify-between border-b border-white/10 px-5">
        <Link href="/vendeur" className="min-w-0">
          <BrandMark inverted />
          <p className="mt-1 pl-[38px] text-[10px] font-medium uppercase tracking-[0.14em] text-white/55">
            Espace vendeur
          </p>
        </Link>
        <button
          type="button"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white lg:hidden"
          onClick={() => setOpenPath(null)}
          aria-label="Fermer le menu"
          title="Fermer le menu"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = isActive(item)
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpenPath(null)}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-colors',
                active
                  ? 'bg-[#1A4236] text-white'
                  : 'text-white/68 hover:bg-white/8 hover:text-white',
              )}
            >
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center">
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          )
        })}

        <div className="mt-4 border-t border-white/10 pt-4">
          <Link
            href={user ? `/boutique/${encodeURIComponent(user.id)}` : '/'}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] text-white/60 transition-colors hover:bg-white/8 hover:text-white"
          >
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center">
              <ExternalLink className="h-[17px] w-[17px]" aria-hidden="true" />
            </span>
            <span>Voir ma boutique</span>
          </Link>
        </div>
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1C493C] text-xs font-semibold text-white">
            {getInitials(user?.display_name, 'V')}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">
              {user?.display_name || 'Vendeur'}
            </p>
            <p className="truncate text-[11px] text-white/55">{roleLabel}</p>
          </div>
          <NotificationsCenter
            side="right"
            className="hidden h-8 w-8 rounded-lg text-white/60 hover:bg-white/10 hover:text-white lg:inline-flex"
          />
          <button
            type="button"
            onClick={() => logout()}
            aria-label="Déconnexion"
            title="Déconnexion"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/60 transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-[17px] w-[17px]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-[100dvh] bg-background">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[260px] lg:block">{Sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-foreground/45" onClick={() => setOpenPath(null)} />
          <div className="absolute inset-y-0 left-0 w-[260px]">{Sidebar}</div>
        </div>
      )}

      <div className="lg:pl-[260px]">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur lg:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setOpenPath(pathname)}
              aria-label="Ouvrir le menu"
              title="Ouvrir le menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-foreground hover:bg-secondary"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <BrandMark />
          </div>
          <div className="flex items-center gap-1.5">
            <NotificationsCenter />
            <span className="rounded-full bg-[#F6F7F5] px-2.5 py-1 text-[11px] font-medium text-foreground">
              {roleLabel}
            </span>
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  )
}
