'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Trash2 } from '@/components/icons'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { v2Trust } from '@/lib/v2/client'
import { searchHref, type SearchCriteria } from '@/lib/v2/search-alerts'
import type { SavedSearch } from '@/lib/v2/types'
import { useAuth } from '@/stores/auth'
import { EmptyList } from './empty-list'

export function SearchAlerts() {
  const userId = useAuth((s) => s.user?.id)
  const [searches, setSearches] = useState<SavedSearch[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!userId) return
    let active = true
    v2Trust
      .listSavedSearches({ limit: 100 })
      .then((res) => {
        if (active) setSearches(res.saved_searches ?? [])
      })
      .catch((err) => {
        console.error('saved searches', err)
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [userId])

  async function toggle(search: SavedSearch, on: boolean) {
    const show = (enabled: boolean) =>
      setSearches((all) => all && all.map((s) => (s.id === search.id ? { ...s, notify_enabled: enabled } : s)))
    show(on)
    try {
      await v2Trust.setSearchAlerts(search.id, on)
    } catch (err) {
      show(!on)
      toast.error(err instanceof Error ? err.message : 'Changement impossible.')
    }
  }

  async function remove(search: SavedSearch) {
    try {
      await v2Trust.deleteSavedSearch(search.id)
      setSearches((all) => all && all.filter((s) => s.id !== search.id))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Suppression impossible.')
    }
  }

  if (failed) {
    return <EmptyList title="Chargement impossible" text="Vérifiez votre connexion." href="/favoris?vue=alertes" action="Réessayer" />
  }
  if (!searches) return <Skeleton className="h-40 rounded-2xl" />
  if (searches.length === 0) {
    return (
      <EmptyList
        title="Aucune alerte"
        text="Faites une recherche dans le catalogue, puis touchez M'avertir des nouvelles annonces."
        href="/catalogue"
        action="Faire une recherche"
      />
    )
  }
  return (
    <ul className="divide-y divide-foreground/8 border-y border-foreground/8">
      {searches.map((search) => (
        <li key={search.id} className="flex items-center gap-4 py-4">
          <Link
            href={searchHref(search.query_params as SearchCriteria)}
            className="min-w-0 flex-1 font-semibold text-foreground hover:text-accent"
          >
            <span className="line-clamp-2">{search.name}</span>
          </Link>
          <Switch
            checked={search.notify_enabled}
            onCheckedChange={(on) => void toggle(search, on)}
            aria-label={`M'avertir pour ${search.name}`}
          />
          <Button variant="ghost" size="icon" onClick={() => remove(search)} aria-label={`Supprimer l'alerte ${search.name}`}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        </li>
      ))}
    </ul>
  )
}
