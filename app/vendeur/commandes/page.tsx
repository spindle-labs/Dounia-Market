'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Search, Eye, Clock, PackageCheck } from '@/components/icons'
import { toast } from 'sonner'
import { useAuth } from '@/stores/auth'
import { v2SellerOrders } from '@/lib/v2/client'
import type { SellerSuborderNextStatus, SellerSuborderView } from '@/lib/v2/types'
import {
  EmptyState,
  FULFILLMENT_LABELS,
  LoadingRows,
  PageHeader,
  StatusBadge,
  formatCurrency,
  formatDate,
  getErrorMessage,
  parseDeliveryAddress,
} from '@/components/merchant/merchant-kit'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const STATUS_TABS = [
  { id: 'all', label: 'Toutes' },
  { id: 'confirmed', label: 'À préparer (espèces)' },
  { id: 'paid', label: 'Payées' },
  { id: 'preparing', label: 'En préparation' },
  { id: 'ready_for_pickup', label: 'Prêtes' },
  { id: 'shipped', label: 'Expédiées' },
  { id: 'delivered', label: 'Livrées' },
  { id: 'disputed', label: 'Litiges' },
] as const

export default function MerchantOrdersPage() {
  const authStatus = useAuth((s) => s.status)
  const [orders, setOrders] = useState<SellerSuborderView[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedStatus, setSelectedStatus] = useState<string>('all')
  const [busyId, setBusyId] = useState<string | null>(null)

  const reload = useCallback(async (statusFilter: string) => {
    setLoading(true)
    try {
      const res = await v2SellerOrders.list({
        status: statusFilter !== 'all' ? statusFilter : undefined,
        limit: 100,
      })
      setOrders(res.suborders ?? [])
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erreur lors du chargement des commandes.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (authStatus !== 'authenticated') return
    let active = true

    v2SellerOrders
      .list({
        status: selectedStatus !== 'all' ? selectedStatus : undefined,
        limit: 100,
      })
      .then((res) => {
        if (active) setOrders(res.suborders ?? [])
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Erreur lors du chargement des commandes.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [authStatus, selectedStatus])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return orders
    return orders.filter((sub) => {
      const addr = parseDeliveryAddress(sub.delivery_address)
      return (
        sub.order_reference.toLowerCase().includes(q) ||
        sub.id.toLowerCase().includes(q) ||
        (sub.tracking_code || '').toLowerCase().includes(q) ||
        (addr.recipientName || sub.buyer_name).toLowerCase().includes(q) ||
        addr.city.toLowerCase().includes(q) ||
        (addr.phone || sub.buyer_phone || '').toLowerCase().includes(q)
      )
    })
  }, [orders, search])

  const handleQuickStatus = async (suborderId: string, nextStatus: SellerSuborderNextStatus) => {
    setBusyId(suborderId)
    try {
      const updated = await v2SellerOrders.updateStatus(suborderId, { status: nextStatus })
      setOrders((prev) =>
        prev.map((o) => (o.id === suborderId ? { ...o, status: updated.status } : o)),
      )
      toast.success('Commande mise à jour.')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Impossible de modifier le statut.'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Commandes reçues"
        subtitle="Préparez les articles, puis confirmez la remise avec le code PIN de l'acheteur."
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={() => reload(selectedStatus)}
            disabled={loading}
          >
            Actualiser
          </Button>
        }
      />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Référence, client, ville ou code de suivi..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-card pl-9"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (tab.id !== selectedStatus) {
                  setLoading(true)
                  setSelectedStatus(tab.id)
                }
              }}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedStatus === tab.id
                  ? 'bg-primary font-semibold text-primary-foreground shadow-xs'
                  : 'border border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
        {loading ? (
          <div className="p-6">
            <LoadingRows count={5} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12">
            <EmptyState
              title="Aucune commande trouvée"
              message={
                search
                  ? 'Aucun résultat ne correspond à votre recherche.'
                  : 'Vous n\'avez aucune commande dans ce statut pour le moment.'
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="block w-full text-left text-sm md:table md:min-w-[720px]">
              <thead className="hidden border-b border-border bg-secondary/40 text-xs font-semibold uppercase tracking-wider text-muted-foreground md:table-header-group">
                <tr>
                  <th className="px-5 py-3">Référence</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Remise / Destinataire</th>
                  <th className="px-5 py-3">Net vendeur</th>
                  <th className="px-5 py-3">Statut</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="block divide-y divide-border md:table-row-group">
                {filtered.map((sub) => {
                  const addr = parseDeliveryAddress(sub.delivery_address)
                  const busy = busyId === sub.id
                  return (
                    <tr
                      key={sub.id}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-4 py-3.5 transition-colors hover:bg-secondary/20 md:table-row"
                    >
                      <td className="order-1 min-w-0 md:px-5 md:py-3.5">
                        <p className="font-mono text-xs font-semibold text-foreground">
                          {sub.order_reference}
                        </p>
                        {sub.tracking_code && (
                          <p className="mt-0.5 font-mono text-[11px] text-accent">
                            Suivi: {sub.tracking_code}
                          </p>
                        )}
                      </td>
                      <td className="order-5 text-xs text-muted-foreground md:px-5 md:py-3.5">
                        {formatDate(sub.created_at)}
                      </td>
                      <td className="order-3 min-w-0 md:px-5 md:py-3.5">
                        <p className="text-xs font-medium text-foreground">
                          {addr.recipientName || sub.buyer_name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {addr.city || FULFILLMENT_LABELS[sub.fulfillment_mode] || sub.fulfillment_mode}
                        </p>
                      </td>
                      <td className="order-4 text-right md:px-5 md:py-3.5 md:text-left">
                        <p className="font-semibold text-foreground tabular-nums">
                          {formatCurrency(sub.seller_net_minor, sub.currency)}
                        </p>
                        <p className="hidden text-[11px] text-muted-foreground tabular-nums md:block">
                          Total client : {formatCurrency(sub.subtotal_minor + sub.shipping_minor, sub.currency)}
                        </p>
                      </td>
                      <td className="order-2 text-right md:px-5 md:py-3.5 md:text-left">
                        <StatusBadge status={sub.status} />
                      </td>
                      <td className="order-6 text-right md:px-5 md:py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          {(sub.status === 'paid' || sub.status === 'confirmed') && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => handleQuickStatus(sub.id, 'preparing')}
                              className="h-10 gap-1 border-accent/30 text-xs text-accent hover:bg-accent/10 md:h-8"
                            >
                              <Clock className="h-3.5 w-3.5" />
                              Préparer
                            </Button>
                          )}
                          {sub.status === 'preparing' && sub.fulfillment_mode === 'pickup' && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => handleQuickStatus(sub.id, 'ready_for_pickup')}
                              className="h-10 gap-1 text-xs md:h-8"
                            >
                              <PackageCheck className="h-3.5 w-3.5" />
                              Prête
                            </Button>
                          )}
                          <Button asChild size="sm" variant="ghost" className="h-10 gap-1 text-xs md:h-8">
                            <Link href={`/vendeur/commandes/${sub.id}`}>
                              <Eye className="h-3.5 w-3.5" />
                              Détails
                            </Link>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
