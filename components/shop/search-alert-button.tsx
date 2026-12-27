'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Bell, Check } from '@/components/icons'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { v2Trust } from '@/lib/v2/client'
import { sameSearch, type SearchCriteria } from '@/lib/v2/search-alerts'
import type { SavedSearch } from '@/lib/v2/types'
import { useAuth } from '@/stores/auth'

const MAX_NAME_BYTES = 120

/** Cuts a name to what the server accepts, which counts bytes and not letters. */
function shortName(name: string): string {
  const size = (text: string) => new TextEncoder().encode(text).length
  let out = name
  while (size(out) > MAX_NAME_BYTES) out = [...out].slice(0, -1).join('')
  return out.trim()
}

/** Saves the search on screen, and tells the person when a new listing answers it. */
export function SearchAlertButton({ name, criteria }: { name: string; criteria: SearchCriteria }) {
  const router = useRouter()
  const pathname = usePathname()
  const signedIn = useAuth((s) => s.status === 'authenticated')
  const [searches, setSearches] = useState<SavedSearch[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!signedIn) return
    let active = true
    v2Trust
      .listSavedSearches({ limit: 100 })
      .then((res) => {
        if (active) setSearches(res.saved_searches ?? [])
      })
      .catch((err) => console.error('saved searches', err)) // The button then offers to save it again.
    return () => {
      active = false
    }
  }, [signedIn])

  const saved = searches.find((s) => sameSearch(s, criteria))
  if (saved?.notify_enabled) {
    return (
      <Button asChild variant="secondary" size="sm" className="gap-1.5 rounded-full px-3.5 text-xs text-accent">
        <Link href="/favoris?vue=alertes">
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          Alerte active
        </Link>
      </Button>
    )
  }

  async function save() {
    if (!signedIn) {
      router.push(`/auth/login?next=${encodeURIComponent(pathname + window.location.search)}`)
      return
    }
    setSaving(true)
    try {
      const alert = saved
        ? await v2Trust.setSearchAlerts(saved.id, true)
        : await v2Trust.createSavedSearch({ name: shortName(name), notify_enabled: true, query_params: { ...criteria } })
      setSearches((all) => [alert, ...all.filter((s) => s.id !== alert.id)])
      toast.success('Alerte créée', { description: 'Vous serez averti des nouvelles annonces de cette recherche.' })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "L'alerte n'a pas pu être créée.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Button variant="secondary" size="sm" onClick={save} disabled={saving} className="gap-1.5 rounded-full px-3.5 text-xs">
      <Bell className="h-3.5 w-3.5" aria-hidden="true" />
      M&apos;avertir des nouvelles annonces
    </Button>
  )
}
