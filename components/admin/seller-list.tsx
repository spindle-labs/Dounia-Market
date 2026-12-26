'use client'

import { useEffect, useState } from 'react'
import { Search, Star } from '@/components/icons'
import { useAuth } from '@/stores/auth'
import { v2Admin } from '@/lib/v2/client'
import { formatRatingFromBp } from '@/lib/v2/money'
import type { AdminSellerSummary } from '@/lib/v2/types'
import {
  EmptyState,
  LoadingRows,
  StatusBadge,
  getErrorMessage,
} from '@/components/admin/admin-kit'
import { RemoveBadge } from '@/components/admin/remove-badge'
import { Input } from '@/components/ui/input'
import { getSellerLevelLabel } from '@/components/shop/v2-labels'
import {
  Select as UiSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

/** Every seller, whatever their level. */
export function SellerList() {
  const authStatus = useAuth((s) => s.status)

  const [sellers, setSellers] = useState<AdminSellerSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [failure, setFailure] = useState<string | null>(null)

  // Filters for All Sellers tab
  const [search, setSearch] = useState('')
  const [verificationFilter, setVerificationFilter] = useState('all')
  const [tierFilter, setTierFilter] = useState('all')
  const [round, setRound] = useState(0)
  const me = useAuth((s) => s.user?.id)

  useEffect(() => {
    if (authStatus !== 'authenticated') return
    let active = true

    const timer = setTimeout(() => {
      v2Admin
        .listSellers({
          q: search.trim() || undefined,
          verification_status: verificationFilter !== 'all' ? verificationFilter : undefined,
          tier: tierFilter !== 'all' ? Number(tierFilter) : undefined,
          limit: 100,
        })
        .then(
          (res) => {
            if (!active) return
            setSellers(res.sellers ?? [])
            setFailure(null)
          },
          (err) => active && setFailure(getErrorMessage(err, 'Les vendeurs ne se chargent pas.')),
        )
        .finally(() => {
          if (active) setLoading(false)
        })
    }, 180)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [authStatus, search, verificationFilter, tierFilter, round])

  return (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative max-w-md flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                placeholder="Nom, boutique, ville, email ou téléphone..."
                value={search}
                onChange={(e) => {
                  setLoading(true)
                  setSearch(e.target.value)
                }}
                className="rounded-xl bg-[#F6F7F5] pl-9 dark:bg-secondary/60"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <UiSelect
                value={verificationFilter}
                onValueChange={(v) => {
                  setLoading(true)
                  setVerificationFilter(v)
                }}
              >
                <SelectTrigger className="w-52 bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes les vérifications</SelectItem>
                  <SelectItem value="unverified">Non vérifiés</SelectItem>
                  <SelectItem value="pending">En attente</SelectItem>
                  <SelectItem value="verified">Vérifiés</SelectItem>
                  <SelectItem value="rejected">Rejetés</SelectItem>
                  <SelectItem value="suspended">Suspendus</SelectItem>
                </SelectContent>
              </UiSelect>

              <UiSelect
                value={tierFilter}
                onValueChange={(v) => {
                  setLoading(true)
                  setTierFilter(v)
                }}
              >
                <SelectTrigger className="w-48 bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les niveaux</SelectItem>
                  <SelectItem value="0">Particulier</SelectItem>
                  <SelectItem value="1">Vendeur vérifié</SelectItem>
                  <SelectItem value="2">Entreprise vérifiée</SelectItem>
                </SelectContent>
              </UiSelect>
            </div>
          </div>

          {failure ? (
            <EmptyState title="Les vendeurs ne s'affichent pas" hint={failure} />
          ) : loading ? (
            <LoadingRows rows={6} />
          ) : sellers.length === 0 ? (
            <EmptyState
              title="Aucun vendeur trouvé"
              hint="Aucun profil vendeur ne correspond aux filtres sélectionnés."
            />
          ) : (
            <div className="relative overflow-x-auto rounded-2xl border border-border bg-card">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="border-b border-border bg-[#F6F7F5] text-[11px] uppercase tracking-wider text-muted-foreground dark:bg-secondary/50">
                  <tr>
                    <th className="px-4 py-3 font-medium">Vendeur</th>
                    <th className="px-4 py-3 font-medium">Ville</th>
                    <th className="px-4 py-3 font-medium">Niveau</th>
                    <th className="px-4 py-3 font-medium">Vérification</th>
                    <th className="px-4 py-3 font-medium">Annonces</th>
                    <th className="px-4 py-3 font-medium">Note</th>
                    <th className="px-4 py-3">
                      <span className="sr-only">Badge</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {sellers.map((s) => (
                    <tr key={s.user_id} className="hover:bg-[#F6F7F5]/60 dark:hover:bg-secondary/30">
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground">{s.display_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {s.business_name || s.email || s.phone || '-'}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {s.city || '-'} ({s.country_code})
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-[#F6F7F5] px-2.5 py-0.5 text-xs font-medium tabular-nums dark:bg-secondary">
                          {getSellerLevelLabel(s.tier)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={s.verification_status} />
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-foreground">
                        {s.active_listings_count} / {s.total_listings_count}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {s.rating_count > 0 ? (
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-foreground">
                            <Star className="h-3.5 w-3.5 text-[#C9872B]" aria-hidden="true" />
                            {formatRatingFromBp(s.rating_avg_bp)}
                            <span className="text-muted-foreground">({s.rating_count})</span>
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-right">
                        {s.verification_status === 'verified' && s.tier > 0 && s.user_id !== me && (
                          <RemoveBadge userId={s.user_id} name={s.display_name} onRemoved={() => setRound((n) => n + 1)} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
  )
}
