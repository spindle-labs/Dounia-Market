'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Package,
  ShoppingBag,
  Wallet,
  AlertTriangle,
  PlusCircle,
  ArrowRight,
  TrendingUp,
  Lock,
} from '@/components/icons'
import { useAuth } from '@/stores/auth'
import { v2Catalog, v2SellerOrders, v2Wallet } from '@/lib/v2/client'
import type { ListingSummary, SellerSuborderView, WalletBalance } from '@/lib/v2/types'
import {
  PageHeader,
  StatCard,
  StatusBadge,
  LoadingRows,
  EmptyState,
  formatCurrency,
  formatDate,
  parseDeliveryAddress,
} from '@/components/merchant/merchant-kit'
import { FULFILLMENT_LABELS } from '@/components/shop/v2-labels'
import { Button } from '@/components/ui/button'

export default function MerchantDashboardPage() {
  const status = useAuth((s) => s.status)
  const seller = useAuth((s) => s.seller)

  const [balances, setBalances] = useState<WalletBalance[]>([])
  const [listings, setListings] = useState<ListingSummary[]>([])
  const [listingsTotal, setListingsTotal] = useState(0)
  const [suborders, setSuborders] = useState<SellerSuborderView[]>([])
  const [ordersTotal, setOrdersTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (status !== 'authenticated') return
    let active = true

    Promise.allSettled([
      v2Wallet.balances(),
      v2Catalog.listMyListings({ limit: 100 }),
      v2SellerOrders.list({ limit: 20 }),
    ])
      .then(([balRes, listRes, ordRes]) => {
        if (!active) return
        if (balRes.status === 'fulfilled') {
          setBalances(balRes.value.balances ?? [])
        }
        if (listRes.status === 'fulfilled') {
          setListings(listRes.value.items ?? [])
          setListingsTotal(listRes.value.total ?? (listRes.value.items?.length ?? 0))
        }
        if (ordRes.status === 'fulfilled') {
          setSuborders(ordRes.value.suborders ?? [])
          setOrdersTotal(ordRes.value.total ?? (ordRes.value.suborders?.length ?? 0))
        }
        if (
          balRes.status === 'rejected' &&
          listRes.status === 'rejected' &&
          ordRes.status === 'rejected'
        ) {
          setError("Impossible de charger les données de l'espace vendeur.")
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [status])

  const primaryBalance =
    balances.find((b) => b.currency === 'XAF') || balances[0] || {
      currency: 'XAF' as const,
      available_minor: 0,
      held_in_escrow_minor: 0,
      pending_payouts_minor: 0,
    }

  const secondaryBalancesHint = balances
    .filter((b) => b.currency !== primaryBalance.currency)
    .map((b) => formatCurrency(b.available_minor, b.currency))
    .join(' | ')

  const activeListings = listings.filter((l) => l.status === 'active').length
  const draftListings = listings.filter((l) => l.status === 'draft').length
  const draftsText =
    draftListings === 0 ? 'Aucun brouillon' : `${draftListings} brouillon${draftListings > 1 ? 's' : ''} à publier`
  const lowStockListings = listings.filter((l) => l.status === 'active' && l.stock_qty <= 2).length

  const ordersToPrepare = suborders.filter(
    (s) => ['confirmed', 'paid', 'preparing'].includes(s.status),
  ).length
  const disputedCount = suborders.filter((s) => s.status === 'disputed').length

  const verificationStatus = seller?.profile.verification_status ?? 'unverified'
  const recentOrders = suborders.slice(0, 5)

  return (
    <div className="space-y-8">
      <PageHeader
        title="Vue d'ensemble"
        subtitle="Vos ventes, vos annonces et votre argent."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm" className="gap-2">
              <Link href="/vendeur/produits/nouveau">
                <PlusCircle className="h-4 w-4" />
                Nouvelle annonce
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="gap-2">
              <Link href="/vendeur/finances">
                <Wallet className="h-4 w-4" />
                Demander un retrait
              </Link>
            </Button>
          </div>
        }
      />

      {(verificationStatus === 'unverified' || verificationStatus === 'rejected') && (
        <div className="rounded-2xl bg-[#F6F7F5] p-4 dark:bg-secondary/60">
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">
                Faites vérifier votre compte
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Le badge vérifié rassure les acheteurs. Une entreprise vérifiée peut ouvrir plusieurs boutiques.
              </p>
            </div>
            <Button asChild variant="outline" size="sm" className="shrink-0 text-xs">
              <Link href="/devenir-vendeur">Faire vérifier mon compte</Link>
            </Button>
          </div>
        </div>
      )}

      {verificationStatus === 'pending' && (
        <div className="rounded-2xl bg-[#F6F7F5] p-4 dark:bg-secondary/60">
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">Votre dossier vendeur est chez nous</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Sa réponse arrivera dans vos notifications. Vous pouvez continuer à vendre.
              </p>
            </div>
            <Button asChild variant="outline" size="sm" className="shrink-0 text-xs">
              <Link href="/devenir-vendeur">Suivre mon dossier</Link>
            </Button>
          </div>
        </div>
      )}

      {loading ? (
        <LoadingRows count={4} />
      ) : error ? (
        <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-6 text-center text-sm text-destructive">
          {error}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              href="/vendeur/finances"
              label={`Solde disponible (${primaryBalance.currency})`}
              value={formatCurrency(primaryBalance.available_minor, primaryBalance.currency)}
              hint={
                secondaryBalancesHint
                  ? `Autres devises : ${secondaryBalancesHint}`
                  : 'Prêt pour retrait Mobile Money ou virement'
              }
              icon={<TrendingUp className="h-4 w-4" />}
            />
            <StatCard
              href="/vendeur/finances"
              label="Argent en attente"
              value={formatCurrency(primaryBalance.held_in_escrow_minor, primaryBalance.currency)}
              hint={
                primaryBalance.pending_payouts_minor > 0
                  ? `Retraits en attente : ${formatCurrency(primaryBalance.pending_payouts_minor, primaryBalance.currency)}`
                  : "Versé dès que l'acheteur confirme"
              }
              icon={<Lock className="h-4 w-4" />}
            />
            <StatCard
              href="/vendeur/commandes"
              label="Commandes à traiter"
              value={ordersToPrepare}
              hint={
                disputedCount > 0
                  ? `${ordersTotal} au total, ${disputedCount} en litige`
                  : `${ordersTotal} au total`
              }
              icon={<ShoppingBag className="h-4 w-4" />}
            />
            <StatCard
              href="/vendeur/produits"
              label="Annonces actives"
              value={`${activeListings} / ${listingsTotal}`}
              hint={
                lowStockListings > 0
                  ? `${lowStockListings} avec stock faible, ${draftsText}`
                  : draftsText
              }
              icon={
                lowStockListings > 0 ? (
                  <AlertTriangle className="h-4 w-4" />
                ) : (
                  <Package className="h-4 w-4" />
                )
              }
            />
          </div>

          <div className="rounded-2xl bg-[#F6F7F5] p-6 dark:bg-secondary/50">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div>
                <h3 className="font-sans text-[15px] font-semibold text-foreground">
                  Quand serez-vous payé ?
                </h3>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
                  À la remise, demandez à l'acheteur son code PIN à 6 chiffres : l'argent arrive aussitôt sur votre solde. Pour une livraison, vous êtes payé au plus tard 3 jours après le départ, ou 7 jours après l'envoi d'un colis.
                </p>
              </div>
              <Button asChild variant="outline" size="sm" className="shrink-0 gap-1.5 bg-card text-xs">
                <Link href="/vendeur/commandes">
                  Gérer mes commandes
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h2 className="font-sans text-[15px] font-semibold text-foreground">Commandes récentes</h2>
                <p className="text-xs text-muted-foreground">Les 5 dernières</p>
              </div>
              <Link
                href="/vendeur/commandes"
                className="flex shrink-0 items-center gap-1 text-xs font-semibold text-accent hover:underline"
              >
                <span className="sr-only">Toutes les commandes</span>
                <span aria-hidden="true">Tout voir</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            {recentOrders.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="Aucune commande pour le moment"
                  message="Publiez vos premières annonces pour recevoir des commandes et suivre vos revenus ici."
                  action={
                    <Button asChild size="sm">
                      <Link href="/vendeur/produits/nouveau">Créer une annonce</Link>
                    </Button>
                  }
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="block w-full text-left text-sm md:table md:min-w-[720px]">
                  <thead className="hidden border-b border-border bg-[#F6F7F5] text-[11px] font-medium uppercase tracking-wider text-muted-foreground dark:bg-secondary/50 md:table-header-group">
                    <tr>
                      <th className="px-5 py-3">Référence</th>
                      <th className="px-5 py-3">Destination</th>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Net vendeur</th>
                      <th className="px-5 py-3">Statut</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="block divide-y divide-border md:table-row-group">
                    {recentOrders.map((sub) => {
                      const addr = parseDeliveryAddress(sub.delivery_address)
                      return (
                        <tr
                          key={sub.id}
                          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-4 py-3.5 transition-colors hover:bg-secondary/20 md:table-row"
                        >
                          <td className="order-1 min-w-0 font-mono text-xs font-semibold text-foreground md:px-5 md:py-3.5">
                            {sub.order_reference}
                          </td>
                          <td className="order-3 min-w-0 text-xs text-muted-foreground md:px-5 md:py-3.5">
                            {addr.city || FULFILLMENT_LABELS[sub.fulfillment_mode] || '-'}
                          </td>
                          <td className="order-5 text-xs text-muted-foreground md:px-5 md:py-3.5">
                            {formatDate(sub.created_at)}
                          </td>
                          <td className="order-4 text-right font-semibold text-foreground tabular-nums md:px-5 md:py-3.5 md:text-left">
                            {formatCurrency(sub.seller_net_minor, sub.currency)}
                          </td>
                          <td className="order-2 text-right md:px-5 md:py-3.5 md:text-left">
                            <StatusBadge status={sub.status} />
                          </td>
                          <td className="order-6 text-right md:px-5 md:py-3.5">
                            <Button asChild variant="ghost" size="sm" className="h-10 text-xs md:h-8">
                              <Link href={`/vendeur/commandes/${sub.id}`}>Détails</Link>
                            </Button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
