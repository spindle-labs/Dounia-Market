'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  Package,
  Truck,
  Clock,
  PackageCheck,
  MapPin,
  User,
  Phone,
  Lock,
  Ban,
  Banknote,
  KeyRound,
  Loader2,
} from '@/components/icons'
import { toast } from 'sonner'
import { useAuth } from '@/stores/auth'
import { V2ApiError, v2Escrow, v2SellerOrders } from '@/lib/v2/client'
import type {
  EscrowHold,
  SellerSuborderNextStatus,
  SellerSuborderView,
  Suborder,
} from '@/lib/v2/types'
import {
  FULFILLMENT_LABELS,
  LoadingRows,
  PageHeader,
  StatusBadge,
  formatCurrency,
  formatDate,
  getErrorMessage,
  parseDeliveryAddress,
} from '@/components/merchant/merchant-kit'
import { CourierPanel } from '@/components/merchant/courier-panel'
import { ReturnDecision } from '@/components/merchant/return-decision'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

const HANDOFF_STATUSES = new Set([
  'confirmed',
  'paid',
  'preparing',
  'ready_for_pickup',
  'shipped',
  'delivered',
])
const PREPAID_CANCEL_STATUSES = new Set(['paid', 'preparing', 'ready_for_pickup'])
const CASH_CANCEL_STATUSES = new Set(['confirmed', 'preparing', 'ready_for_pickup', 'shipped'])

export default function MerchantOrderDetailPage() {
  const params = useParams()
  const suborderId = String(params?.id || '')
  const authStatus = useAuth((s) => s.status)

  const [suborder, setSuborder] = useState<SellerSuborderView | null>(null)
  const [escrow, setEscrow] = useState<EscrowHold | null>(null)
  const [trackingCode, setTrackingCode] = useState('')
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState<SellerSuborderNextStatus | null>(null)
  const [pinInput, setPinInput] = useState('')
  const [handingOver, setHandingOver] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [restock, setRestock] = useState(true)
  const [cancelling, setCancelling] = useState(false)

  useEffect(() => {
    if (authStatus !== 'authenticated' || !suborderId) return
    let active = true

    Promise.allSettled([
      v2SellerOrders.get(suborderId),
      v2Escrow.get(suborderId),
    ])
      .then(([orderRes, escrowRes]) => {
        if (!active) return
        if (orderRes.status === 'fulfilled') {
          setSuborder(orderRes.value)
          setTrackingCode(orderRes.value.tracking_code ?? '')
        } else if (!(orderRes.reason instanceof V2ApiError && orderRes.reason.status === 404)) {
          toast.error(getErrorMessage(orderRes.reason, 'Impossible de charger la commande.'))
        }
        if (escrowRes.status === 'fulfilled') {
          setEscrow(escrowRes.value)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [authStatus, suborderId])

  const refreshAfterChange = async (updated: Suborder) => {
    setSuborder((prev) => (prev ? { ...prev, ...updated, items: updated.items ?? prev.items } : prev))
    try {
      setEscrow(await v2Escrow.get(updated.id))
    } catch {
      // Cash orders have no escrow.
    }
  }

  const handleHandoff = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!suborder || pinInput.length !== 6) return
    setHandingOver(true)
    try {
      await refreshAfterChange(await v2SellerOrders.confirmHandoff(suborder.id, pinInput))
      setPinInput('')
      toast.success('Remise validée.')
    } catch (err) {
      const status = err instanceof V2ApiError ? err.status : 0
      toast.error(
        status === 403
          ? "Code PIN incorrect. Vérifiez-le avec l'acheteur."
          : status === 429
            ? "Trop d'essais. Réessayez plus tard."
            : getErrorMessage(err, 'Code PIN refusé.'),
      )
    } finally {
      setHandingOver(false)
    }
  }

  const handleCancel = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!suborder || cancelReason.trim().length < 3) return
    setCancelling(true)
    try {
      await refreshAfterChange(
        await v2SellerOrders.cancel(suborder.id, { reason: cancelReason.trim(), restock }),
      )
      setCancelOpen(false)
      setCancelReason('')
      toast.success('Commande annulée.')
    } catch (err) {
      toast.error(getErrorMessage(err, "Impossible d'annuler cette commande."))
    } finally {
      setCancelling(false)
    }
  }

  const handleTransition = async (nextStatus: SellerSuborderNextStatus) => {
    if (!suborder) return
    setUpdating(nextStatus)
    try {
      const updated = await v2SellerOrders.updateStatus(suborder.id, {
        status: nextStatus,
        tracking_code: nextStatus === 'shipped' && trackingCode.trim() ? trackingCode.trim() : undefined,
      })
      setSuborder((prev) =>
        prev
          ? {
              ...prev,
              status: updated.status,
              tracking_code: updated.tracking_code ?? prev.tracking_code,
              updated_at: updated.updated_at,
            }
          : prev,
      )
      if (nextStatus === 'shipped') await refreshAfterChange(updated)
      toast.success('Commande mise à jour.')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erreur lors de la mise à jour du statut.'))
    } finally {
      setUpdating(null)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <LoadingRows count={6} />
      </div>
    )
  }

  if (!suborder) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 py-12 text-center">
        <h2 className="font-display text-xl font-bold text-foreground">Commande introuvable</h2>
        <p className="text-sm text-muted-foreground">
          Cette commande n'existe pas ou ne vous est pas destinée.
        </p>
        <Button asChild variant="outline">
          <Link href="/vendeur/commandes">Retour aux commandes</Link>
        </Button>
      </div>
    )
  }

  const addr = parseDeliveryAddress(suborder.delivery_address)
  const phone = addr.phone || suborder.buyer_phone
  const items = suborder.items ?? []
  const cash = suborder.payment_provider === 'cod'
  const pickup = suborder.fulfillment_mode === 'pickup'
  const total = suborder.subtotal_minor + suborder.shipping_minor
  const canPrepare = suborder.status === 'paid' || suborder.status === 'confirmed'
  const canReady = pickup && suborder.status === 'preparing'
  const canShip =
    !pickup && (suborder.status === 'preparing' || suborder.status === 'ready_for_pickup')
  const canHandOver = HANDOFF_STATUSES.has(suborder.status)
  const canCancel = (cash ? CASH_CANCEL_STATUSES : PREPAID_CANCEL_STATUSES).has(suborder.status)

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm" className="gap-1.5 text-xs text-muted-foreground">
          <Link href="/vendeur/commandes">
            <ArrowLeft className="h-3.5 w-3.5" />
            Retour aux commandes
          </Link>
        </Button>
      </div>

      <PageHeader
        title={`Commande ${suborder.order_reference}`}
        subtitle={`Créée le ${formatDate(suborder.created_at)} | ${FULFILLMENT_LABELS[suborder.fulfillment_mode] || suborder.fulfillment_mode}`}
        action={<StatusBadge status={suborder.status} />}
      />

      <div className="grid gap-6 md:grid-cols-3">
        <div className="space-y-6 md:col-span-2">
          {/* Transition Panel */}
          {(canPrepare || canReady || canShip) && (
            <div className="space-y-4 rounded-xl border border-accent/25 bg-accent/5 p-5 shadow-soft">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Truck className="h-4 w-4 text-accent" />
                  Préparation de la commande
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Mettez le statut à jour à chaque étape pour que l'acheteur suive sa commande.
                </p>
              </div>

              {canShip && (
                <div className="space-y-1.5">
                  <Label htmlFor="tracking-code" className="text-xs">
                    Code de suivi (optionnel pour l'expédition)
                  </Label>
                  <Input
                    id="tracking-code"
                    placeholder="Ex : DM-TRK-2026-0042"
                    value={trackingCode}
                    onChange={(e) => setTrackingCode(e.target.value)}
                    className="bg-card font-mono text-xs"
                  />
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {canPrepare && (
                  <Button
                    size="sm"
                    onClick={() => handleTransition('preparing')}
                    disabled={updating !== null}
                    className="gap-1.5 text-xs"
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {updating === 'preparing' ? 'Mise à jour...' : 'Passer en préparation'}
                  </Button>
                )}
                {canReady && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleTransition('ready_for_pickup')}
                    disabled={updating !== null}
                    className="gap-1.5 bg-card text-xs"
                  >
                    <PackageCheck className="h-3.5 w-3.5" />
                    {updating === 'ready_for_pickup' ? 'Mise à jour...' : 'Prête au retrait'}
                  </Button>
                )}
                {canShip && (
                  <Button
                    size="sm"
                    onClick={() => handleTransition('shipped')}
                    disabled={updating !== null}
                    className="gap-1.5 text-xs"
                  >
                    <Truck className="h-3.5 w-3.5" />
                    {updating === 'shipped' ? 'Mise à jour...' : 'Marquer comme expédiée'}
                  </Button>
                )}
              </div>
            </div>
          )}

          {canHandOver && (
            <form
              onSubmit={handleHandoff}
              className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-soft"
            >
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <KeyRound className="h-4 w-4 text-accent" aria-hidden="true" />
                  Valider la remise
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {cash
                    ? `Encaissez ${formatCurrency(total, suborder.currency)} en espèces, puis saisissez le code PIN de l'acheteur.`
                    : "Quand l'acheteur a vérifié l'article, demandez-lui son code PIN. Votre argent est versé aussitôt sur votre solde."}
                </p>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="handoff-pin" className="text-xs">
                    Code PIN de l'acheteur
                  </Label>
                  <Input
                    id="handoff-pin"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={6}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-44 font-mono text-lg tracking-[0.3em]"
                  />
                </div>
                <Button type="submit" disabled={handingOver || pinInput.length !== 6}>
                  {handingOver && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  Valider la remise
                </Button>
              </div>
            </form>
          )}

          {!pickup && (
            <CourierPanel
              sub={suborder}
              open={canHandOver}
              onChange={(courier) => setSuborder((prev) => (prev ? { ...prev, courier } : prev))}
            />
          )}

          <ReturnDecision
            sub={suborder}
            onChange={(next) => setSuborder((prev) => (prev ? { ...prev, return: next } : prev))}
          />

          {suborder.cancel_note && (
            <p className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm">
              Motif d'annulation : {suborder.cancel_note}
            </p>
          )}

          {/* Items */}
          <div className="rounded-xl border border-border bg-card p-5 shadow-soft">
            <h3 className="mb-4 flex items-center gap-2 font-display text-sm font-bold text-foreground">
              <Package className="h-4 w-4 text-accent" />
              Articles commandés
            </h3>

            {items.length === 0 ? (
              <p className="text-xs text-muted-foreground">Aucun article détaillé.</p>
            ) : (
              <div className="divide-y divide-border">
                {items.map((it) => (
                  <div key={it.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-foreground">{it.title_snapshot}</p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        Quantité: {it.qty} x {formatCurrency(it.unit_price_minor, suborder.currency)}
                        {it.offer_id ? ' | Offre acceptée' : ''}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold text-foreground tabular-nums">
                      {formatCurrency(it.line_total_minor, suborder.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 space-y-2 border-t border-border pt-4 text-xs">
              <div className="flex justify-between text-muted-foreground">
                <span>Sous-total articles</span>
                <span className="tabular-nums">
                  {formatCurrency(suborder.subtotal_minor, suborder.currency)}
                </span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Livraison</span>
                <span className="tabular-nums">
                  {formatCurrency(suborder.shipping_minor, suborder.currency)}
                </span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Commission plateforme</span>
                <span className="tabular-nums">
                  -{formatCurrency(suborder.commission_minor, suborder.currency)}
                </span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-sm font-bold text-foreground">
                <span>Net vendeur</span>
                <span className="text-accent tabular-nums">
                  {formatCurrency(suborder.seller_net_minor, suborder.currency)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="space-y-3 rounded-xl border border-border bg-card p-5 shadow-soft">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-foreground">
              <User className="h-4 w-4 text-accent" />
              Destinataire et remise
            </h3>
            <div className="space-y-2 text-xs text-muted-foreground">
              <p className="text-sm font-medium text-foreground">
                {addr.recipientName || suborder.buyer_name}
              </p>
              {phone && (
                <a
                  href={`tel:${phone.replace(/[^\d+]/g, '')}`}
                  className="flex min-h-10 items-center gap-1.5 text-sm font-medium tabular-nums text-foreground hover:text-primary md:min-h-0"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {phone}
                </a>
              )}
              {(addr.line || addr.city || addr.district) && (
                <p className="flex items-start gap-1.5">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    {addr.line && (
                      <>
                        {addr.line}
                        <br />
                      </>
                    )}
                    {[addr.district, addr.city, addr.countryCode].filter(Boolean).join(', ')}
                  </span>
                </p>
              )}
              {addr.notes && (
                <p className="rounded-lg bg-secondary/40 p-2.5 text-[11px] text-foreground">
                  Note: {addr.notes}
                </p>
              )}
              {suborder.tracking_code && (
                <p className="rounded-lg border border-border bg-secondary/30 p-2 font-mono text-[11px] text-foreground">
                  Suivi: {suborder.tracking_code}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-border bg-card p-5 shadow-soft">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-foreground">
                {cash ? (
                  <Banknote className="h-4 w-4 text-accent" aria-hidden="true" />
                ) : (
                  <Lock className="h-4 w-4 text-accent" aria-hidden="true" />
                )}
                {cash ? 'Paiement à la remise' : 'Paiement protégé'}
              </h3>
              {escrow && <StatusBadge status={escrow.status} />}
            </div>
            {escrow ? (
              <div className="space-y-1.5 text-xs text-muted-foreground">
                <div className="flex justify-between">
                  <span>Montant brut</span>
                  <span className="font-medium text-foreground tabular-nums">
                    {formatCurrency(escrow.gross_minor, escrow.currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Net vendeur</span>
                  <span className="font-medium text-foreground tabular-nums">
                    {formatCurrency(escrow.seller_net_minor, escrow.currency)}
                  </span>
                </div>
                {escrow.auto_release_at && escrow.status === 'held' && (
                  <p className="pt-1 text-[11px]">
                    Sans réponse de l'acheteur, vous êtes payé le {formatDate(escrow.auto_release_at)}.
                  </p>
                )}
                {escrow.released_at && (
                  <p className="pt-1 text-[11px]">Libéré le: {formatDate(escrow.released_at)}</p>
                )}
                {escrow.disputed_at && (
                  <p className="pt-1 text-[11px] text-rose-600">
                    Litige ouvert le: {formatDate(escrow.disputed_at)}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {cash
                  ? `Vous gardez les ${formatCurrency(total, suborder.currency)} encaissés. La commission de ${formatCurrency(suborder.commission_minor, suborder.currency)} est retirée de votre solde après la remise.`
                  : "Le paiement de l'acheteur n'est pas encore confirmé."}
              </p>
            )}
          </div>

          {canCancel && (
            <Button
              type="button"
              variant="outline"
              className="w-full gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => setCancelOpen(true)}
            >
              <Ban className="h-4 w-4" aria-hidden="true" />
              Annuler cette commande
            </Button>
          )}
        </div>
      </div>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Annuler cette commande ?</DialogTitle>
            <DialogDescription>
              {cash
                ? "L'acheteur verra le motif. Aucune commission ne vous est retirée."
                : "L'acheteur verra le motif et sera remboursé en totalité."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCancel} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cancel-reason">Motif, visible par l'acheteur</Label>
              <Textarea
                id="cancel-reason"
                rows={3}
                maxLength={500}
                required
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Ex : article abîmé, client absent..."
              />
            </div>
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-secondary/40 p-3 text-sm">
              <Checkbox
                checked={restock}
                onCheckedChange={(v) => setRestock(v === true)}
                className="mt-0.5"
              />
              <span>Remettre les articles en vente</span>
            </label>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCancelOpen(false)}
                disabled={cancelling}
              >
                Retour
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={cancelling || cancelReason.trim().length < 3}
              >
                {cancelling && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Annuler la commande
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
