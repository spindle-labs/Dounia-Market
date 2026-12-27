'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ShieldCheck } from '@/components/icons'
import { Skeleton } from '@/components/ui/skeleton'
import type { FollowedSeller } from '@/lib/v2/types'
import { useAuth } from '@/stores/auth'
import { useFollows } from '@/stores/follows'
import { EmptyList } from './empty-list'
import { FollowButton } from './follow-button'

export function FollowedShops() {
  const userId = useAuth((s) => s.user?.id)
  const load = useFollows((s) => s.load)
  // The list as it was read: a shop left by mistake stays there to be followed again.
  const [shops, setShops] = useState<FollowedSeller[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!userId) return
    load(userId, true)
      .then(() => setShops(useFollows.getState().sellers))
      .catch((err) => {
        console.error('followed sellers', err)
        setFailed(true)
      })
  }, [userId, load])

  if (failed) {
    return <EmptyList title="Chargement impossible" text="Vérifiez votre connexion." href="/favoris?vue=boutiques" action="Réessayer" />
  }
  if (!shops) return <Skeleton className="h-40 rounded-2xl" />
  if (shops.length === 0) {
    return (
      <EmptyList
        title="Vous ne suivez aucune boutique"
        text="Ouvrez une annonce et touchez Suivre à côté du vendeur. Ses nouvelles annonces arriveront dans vos notifications."
        href="/catalogue"
        action="Voir le catalogue"
      />
    )
  }
  return (
    <ul className="divide-y divide-foreground/8 border-y border-foreground/8">
      {shops.map((shop) => (
        <li key={shop.seller_id} className="flex items-center justify-between gap-4 py-4">
          <Link href={`/boutique/${encodeURIComponent(shop.seller_id)}`} className="group min-w-0">
            <span className="flex items-center gap-1.5 font-semibold text-foreground group-hover:text-accent">
              <span className="truncate">{shop.name}</span>
              {shop.verified && <ShieldCheck size={14} color="var(--accent)" className="shrink-0" aria-label="Vendeur vérifié" />}
            </span>
            <span className="mt-0.5 block text-[13px] text-muted-foreground tabular-nums">
              {[shop.city, `${shop.active_listings} annonce${shop.active_listings > 1 ? 's' : ''}`].filter(Boolean).join(', ')}
            </span>
          </Link>
          <FollowButton seller={shop} className="shrink-0 bg-secondary shadow-none hover:bg-secondary/70" />
        </li>
      ))}
    </ul>
  )
}
