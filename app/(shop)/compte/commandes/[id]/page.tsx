'use client'

import { use, useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  Loader2,
  MapPin,
  Package,
  ShieldCheck,
  Star,
  Truck,
  RotateCcw,
} from '@/components/icons'
import { toast } from 'sonner'
import { v2Escrow, v2Orders, v2Trust } from '@/lib/v2/client'
import { formatMinor } from '@/lib/v2/money'
import { buyAgain } from '@/lib/v2/buy-again'
import { usePendingOrder } from '@/lib/v2/use-pending-order'
import type { EscrowHold, Order, Suborder } from '@/lib/v2/types'
import { useAuth } from '@/stores/auth'
import {
  CANCEL_REASON_LABELS,
  PAYMENT_PROVIDER_LABELS,
  PAYMENT_STATUS_LABELS,
  formatDateFr,
  formatDeliveryFee,
  formatDeliveryAddressSummary,
  getFulfillmentLabel,
} from '@/components/shop/v2-labels'
import { HandoffPin } from '@/components/shop/handoff-pin'
import { OrderPayment } from '@/components/shop/order-payment'
import { OrderStatusBadge } from '@/components/shop/order-status-badge'
import { OrderTimeline } from '@/components/shop/order-timeline'
import { ReturnPanel } from '@/components/shop/return-panel'
import { Badge } from '@/components/ui/badge'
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
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

const CAN_CONFIRM_STATUSES = new Set([
  'confirmed',
  'paid',
  'preparing',
  'ready_for_pickup',
  'shipped',
  'delivered',
])
const CAN_CANCEL_STATUSES = new Set([
  'pending_payment',
  'confirmed',
  'paid',
  'preparing',
  'cancelled',
  'refunded',
])
const CAN_REVIEW_STATUSES = new Set(['delivered', 'completed'])

export default function CommandeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const authStatus = useAuth((s) => s.status)
  // Set by the payment page. It only chooses the message: the server decides whether the order is paid.
  const justPaid = ['succeeded', 'under_review'].includes(useSearchParams().get('kadryza_status') ?? '')

  const [order, setOrder] = useState<Order | null>(null)
  const [escrows, setEscrows] = useState<Record<string, EscrowHold>>({})
  const [fetchState, setFetchState] = useState<'loading' | 'ready' | 'error'>('loading')

  const [reordering, setReordering] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelling, setCancelling] = useState(false)

  const [confirmSub, setConfirmSub] = useState<Suborder | null>(null)
  const [explicitConfirm, setExplicitConfirm] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const [disputeSub, setDisputeSub] = useState<Suborder | null>(null)
  const [disputeReason, setDisputeReason] = useState('')
  const [disputing, setDisputing] = useState(false)

  const [reviewSub, setReviewSub] = useState<Suborder | null>(null)
  const [rating, setRating] = useState(5)
  const [reviewComment, setReviewComment] = useState('')
  const [reviewing, setReviewing] = useState(false)
  const [reviewedSubIds, setReviewedSubIds] = useState<Record<string, boolean>>({})

  const loadOrder = useCallback(async () => {
    setFetchState('loading')
    try {
      const data = await v2Orders.get(id)
      setOrder(data)
      setFetchState('ready')

      const subs = data.suborders ?? []
      const entries = await Promise.allSettled(
        subs.map(async (sub) => {
          const hold = await v2Escrow.get(sub.id)
          return [sub.id, hold] as const
        }),
      )
      const nextEscrows: Record<string, EscrowHold> = {}
      for (const entry of entries) {
        if (entry.status === 'fulfilled') {
          nextEscrows[entry.value[0]] = entry.value[1]
        }
      }
      setEscrows(nextEscrows)
    } catch {
      setFetchState('error')
    }
  }, [id])

  useEffect(() => {
    if (authStatus !== 'authenticated') return
    let active = true
    v2Orders
      .get(id)
      .then(async (data) => {
        if (!active) return
        setOrder(data)
        setFetchState('ready')

        const subs = data.suborders ?? []
        const entries = await Promise.allSettled(
          subs.map(async (sub) => {
            const hold = await v2Escrow.get(sub.id)
            return [sub.id, hold] as const
          }),
        )
        if (!active) return
        const nextEscrows: Record<string, EscrowHold> = {}
        for (const entry of entries) {
          if (entry.status === 'fulfilled') {
            nextEscrows[entry.value[0]] = entry.value[1]
          }
        }
        setEscrows(nextEscrows)
      })
      .catch(() => {
        if (active) setFetchState('error')
      })
    return () => {
      active = false
    }
  }, [authStatus, id])

  usePendingOrder(order, (next) => {
    if (next.status === 'pending_payment') setOrder(next)
    else void loadOrder()
  })

  async function handleBuyAgain() {
    if (!order) return
    setReordering(true)
    try {
      const { added, missing } = await buyAgain((order.suborders ?? []).flatMap((sub) => sub.items ?? []))
      const left = missing.map((m) => `${m.title} : ${m.reason}`).join('. ')
      if (added === 0) toast.error('Rien à remettre dans le panier', { description: left })
      else if (left) toast.warning('Une partie est dans votre panier', { description: left })
      else toast.success('Tout est dans votre panier, aux prix du jour')
    } finally {
      setReordering(false)
    }
  }

  async function handleCancelOrder() {
    if (!order) return
    setCancelling(true)
    try {
      await v2Orders.cancel(order.id)
      toast.success('Commande annulée')
      setCancelOpen(false)
      await loadOrder()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Annulation impossible.')
    } finally {
      setCancelling(false)
    }
  }

  async function handleConfirmDelivery(e: React.FormEvent) {
    e.preventDefault()
    if (!confirmSub) return
    if (!explicitConfirm) return
    setConfirming(true)
    try {
      await v2Orders.confirmDelivery(confirmSub.id, { explicit_confirm: true })
      toast.success('Réception confirmée. Merci !')
      setConfirmSub(null)
      setExplicitConfirm(false)
      await loadOrder()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Confirmation impossible.')
    } finally {
      setConfirming(false)
    }
  }

  async function handleOpenDispute(e: React.FormEvent) {
    e.preventDefault()
    if (!disputeSub || disputeReason.trim().length < 5) {
      toast.error('Décrivez le problème en quelques mots.')
      return
    }
    setDisputing(true)
    try {
      await v2Escrow.openDispute(disputeSub.id, { reason: disputeReason.trim() })
      toast.success("Litige ouvert. L'argent reste bloqué pendant la vérification.")
      setDisputeSub(null)
      setDisputeReason('')
      await loadOrder()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Ouverture du litige impossible.')
    } finally {
      setDisputing(false)
    }
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault()
    if (!reviewSub) return
    setReviewing(true)
    try {
      await v2Trust.submitReview(reviewSub.id, {
        rating,
        comment: reviewComment.trim() || undefined,
      })
      setReviewedSubIds((prev) => ({ ...prev, [reviewSub.id]: true }))
      toast.success('Avis enregistré. Il sera publié quand vous aurez tous les deux donné le vôtre.')
      setReviewSub(null)
      setReviewComment('')
      setRating(5)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Envoi de l'avis impossible.")
    } finally {
      setReviewing(false)
    }
  }

  const state =
    authStatus === 'idle' || authStatus === 'loading'
      ? 'loading'
      : authStatus !== 'authenticated'
        ? 'error'
        : fetchState

  const cash = order?.payment_intent?.provider === 'cod'
  const pickup = order?.fulfillment_mode === 'pickup'
  const canCancelOrder =
    order &&
    ['pending_payment', 'confirmed', 'paid'].includes(order.status) &&
    (order.suborders ?? []).every((sub) => CAN_CANCEL_STATUSES.has(sub.status))
  const addressSummary = formatDeliveryAddressSummary(order?.delivery_address)

  return (
    <div className="container-page py-10 md:py-14">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/compte/commandes"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          Mes commandes
        </Link>

        {state === 'loading' ? (
          <div className="mt-6 space-y-4">
            <Skeleton className="h-10 w-72" />
            <Skeleton className="h-40 rounded-2xl" />
            <Skeleton className="h-32 rounded-2xl" />
          </div>
        ) : state === 'error' || !order ? (
          <div className="mt-8 rounded-2xl border border-border bg-card p-6 text-center">
            <p className="font-semibold">Commande introuvable</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Impossible d'afficher cette commande.
            </p>
            <Button asChild variant="outline" className="mt-6">
              <Link href="/compte/commandes">Retour aux commandes</Link>
            </Button>
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                  Commande {order.reference}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Passée le {formatDateFr(order.created_at, true)} -{' '}
                  {getFulfillmentLabel(order.fulfillment_mode)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <OrderStatusBadge status={order.status} />
                {order.status !== 'pending_payment' && (
                  <Button type="button" variant="outline" size="sm" onClick={handleBuyAgain} disabled={reordering}>
                    <RotateCcw className={cn('h-3.5 w-3.5', reordering && 'animate-spin')} aria-hidden="true" />
                    Racheter
                  </Button>
                )}
                {canCancelOrder && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => setCancelOpen(true)}
                  >
                    <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                    Annuler la commande
                  </Button>
                )}
              </div>
            </div>

            <OrderPayment order={order} justPaid={justPaid} onChange={setOrder} />
            {order.cancel_reason && CANCEL_REASON_LABELS[order.cancel_reason] && (
              <div className="flex items-start gap-3 rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm">
                <Ban className="mt-0.5 h-5 w-5 shrink-0 text-destructive" strokeWidth={1.75} aria-hidden="true" />
                <p>
                  {CANCEL_REASON_LABELS[order.cancel_reason]}
                  {order.status === 'refunded' &&
                    ' Votre remboursement est pris en charge par notre équipe.'}
                </p>
              </div>
            )}

            {/* Order Totals */}
            <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
              <h2 className="font-display text-base font-semibold">Montant</h2>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Sous-total articles</dt>
                  <dd className="tabular-nums">{formatMinor(order.subtotal_minor, order.currency)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Livraison</dt>
                  <dd className="tabular-nums">{formatDeliveryFee(order.shipping_minor, order.currency)}</dd>
                </div>
                <Separator className="my-2" />
                <div className="flex justify-between font-display text-base font-bold">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{formatMinor(order.total_minor, order.currency)}</dd>
                </div>
              </dl>
              {order.payment_intent && (
                <p className="mt-4 rounded-xl bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
                  {PAYMENT_PROVIDER_LABELS[order.payment_intent.provider] ??
                    order.payment_intent.provider}
                  {' : '}
                  {cash && order.status === 'confirmed'
                    ? 'à payer au moment de la remise'
                    : (PAYMENT_STATUS_LABELS[order.payment_intent.status] ??
                      order.payment_intent.status)}
                </p>
              )}
            </div>

            {/* Delivery address */}
            {(addressSummary.recipient || addressSummary.lines.length > 0) && (
              <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
                <h2 className="flex items-center gap-2 font-display text-base font-semibold">
                  <MapPin className="h-4 w-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
                  Adresse de livraison
                </h2>
                <div className="mt-3 space-y-0.5 text-sm text-muted-foreground">
                  {addressSummary.recipient && (
                    <p className="font-medium text-foreground">{addressSummary.recipient}</p>
                  )}
                  {addressSummary.phone && <p>{addressSummary.phone}</p>}
                  {addressSummary.lines.map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                  {addressSummary.notes && <p className="italic">{addressSummary.notes}</p>}
                </div>
              </div>
            )}

            {/* Suborders */}
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold tracking-tight">
                {(order.suborders?.length ?? 0) > 1 ? 'Vos colis' : 'Votre colis'}
              </h2>

              {(order.suborders ?? []).map((sub, idx) => {
                const escrow = escrows[sub.id]
                const canConfirm = CAN_CONFIRM_STATUSES.has(sub.status)
                const canDispute = escrow?.status === 'held'
                const canReview = CAN_REVIEW_STATUSES.has(sub.status) && !reviewedSubIds[sub.id]

                return (
                  <section
                    key={sub.id}
                    className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-soft"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-display text-base font-semibold">
                          Colis {idx + 1}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {sub.tracking_code
                            ? `Suivi : ${sub.tracking_code}`
                            : getFulfillmentLabel(order.fulfillment_mode)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <OrderStatusBadge status={sub.status} kind="suborder" size="sm" />
                        {escrow && (
                          <OrderStatusBadge status={escrow.status} kind="escrow" size="sm" />
                        )}
                      </div>
                    </div>

                    <div className="rounded-xl bg-secondary/30 p-4">
                      <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        <Truck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        Progression
                      </p>
                      <OrderTimeline
                        status={sub.status}
                        createdAt={sub.created_at}
                        deliveredAt={sub.delivered_at}
                        completedAt={sub.completed_at}
                        cancelNote={sub.cancel_note}
                        cash={cash}
                        pickup={pickup}
                      />
                    </div>

                    {canConfirm && sub.courier && (
                      <p className="text-sm">
                        <span className="text-muted-foreground">Votre livreur : </span>
                        <span className="font-medium">{sub.courier.name}</span>
                        {sub.courier.phone && (
                          <>
                            {', '}
                            <a
                              href={`tel:${sub.courier.phone}`}
                              className="font-mono font-medium text-accent hover:underline"
                            >
                              {sub.courier.phone}
                            </a>
                          </>
                        )}
                      </p>
                    )}

                    {canConfirm && <HandoffPin suborderId={sub.id} cash={cash} />}

                    <div>
                      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        <Package className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        Articles
                      </p>
                      <ul className="divide-y divide-border">
                        {(sub.items ?? []).map((it) => (
                          <li
                            key={it.id}
                            className="flex items-center justify-between gap-3 py-2.5 text-sm"
                          >
                            <div className="min-w-0">
                              <p className="font-medium">{it.title_snapshot}</p>
                              <p className="text-xs text-muted-foreground tabular-nums">
                                {it.qty} x {formatMinor(it.unit_price_minor, sub.currency)}
                                {it.offer_id ? ' (prix négocié)' : ''}
                              </p>
                            </div>
                            <span className="shrink-0 font-semibold tabular-nums">
                              {formatMinor(it.line_total_minor, sub.currency)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <ReturnPanel sub={sub} cash={cash} onChange={loadOrder} />

                    <div className="flex flex-wrap gap-2 empty:hidden border-t border-border pt-4">
                      {canConfirm && !cash && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            setConfirmSub(sub)
                            setExplicitConfirm(false)
                          }}
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          J'ai reçu ce colis
                        </Button>
                      )}
                      {canDispute && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => {
                            setDisputeSub(sub)
                            setDisputeReason('')
                          }}
                        >
                          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                          Ouvrir un litige
                        </Button>
                      )}
                      {canReview && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setReviewSub(sub)
                            setRating(5)
                            setReviewComment('')
                          }}
                        >
                          <Star className="h-4 w-4 text-amber-500" aria-hidden="true" />
                          Donner mon avis
                        </Button>
                      )}
                      {reviewedSubIds[sub.id] && (
                        <Badge className="border border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                          Avis envoyé
                        </Badge>
                      )}
                    </div>
                  </section>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* Cancel Order Dialog */}
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Annuler cette commande ?</DialogTitle>
            <DialogDescription>
              La commande {order?.reference} sera annulée.
              {order?.payment_intent?.status === 'settled' &&
                ' Notre équipe vous remboursera la somme payée.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelOpen(false)} disabled={cancelling}>
              Retour
            </Button>
            <Button variant="destructive" onClick={handleCancelOrder} disabled={cancelling}>
              {cancelling ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Annulation
                </>
              ) : (
                'Confirmer annulation'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Delivery PIN Dialog */}
      <Dialog open={confirmSub !== null} onOpenChange={(o) => !o && setConfirmSub(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmer la réception</DialogTitle>
            <DialogDescription>
              {cash
                ? 'À utiliser si vous avez reçu et payé votre colis sans donner votre code PIN.'
                : "Le vendeur est payé dès que vous confirmez. Vous ne pourrez plus ouvrir de litige."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmDelivery} className="space-y-4">
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-secondary/40 p-3 text-xs text-muted-foreground">
              <Checkbox
                checked={explicitConfirm}
                onCheckedChange={(v) => setExplicitConfirm(v === true)}
                className="mt-0.5"
              />
              <span>
                J'ai reçu mon article, je l'ai vérifié et il est conforme.
              </span>
            </label>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmSub(null)}
                disabled={confirming}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={confirming || !explicitConfirm}>
                {confirming ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Validation
                  </>
                ) : (
                  'Confirmer la réception'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Open Dispute Dialog */}
      <Dialog open={disputeSub !== null} onOpenChange={(o) => !o && setDisputeSub(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ouvrir un litige</DialogTitle>
            <DialogDescription>
              L'argent est bloqué tout de suite, le temps que notre équipe examine la situation.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleOpenDispute} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="dispute-reason">Que s'est-il passé ?</Label>
              <Textarea
                id="dispute-reason"
                rows={4}
                required
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                placeholder="Article différent de l'annonce, colis jamais reçu..."
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDisputeSub(null)}
                disabled={disputing}
              >
                Annuler
              </Button>
              <Button type="submit" variant="destructive" disabled={disputing}>
                {disputing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Envoi
                  </>
                ) : (
                  'Ouvrir le litige'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Double-blind Verified Review Dialog */}
      <Dialog open={reviewSub !== null} onOpenChange={(o) => !o && setReviewSub(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Donner mon avis</DialogTitle>
            <DialogDescription>
              Votre avis est publié quand le vendeur a donné le sien, ou au bout de 14 jours.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitReview} className="space-y-4">
            <div className="space-y-2">
              <Label>Note</Label>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-label={`${value} étoile${value > 1 ? 's' : ''}`}
                    aria-pressed={rating === value}
                    onClick={() => setRating(value)}
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-border transition-colors hover:bg-secondary"
                  >
                    <Star
                      className={cn(
                        'h-5 w-5',
                        value <= rating
                          ? 'fill-amber-400 text-amber-500'
                          : 'text-muted-foreground',
                      )}
                      aria-hidden="true"
                    />
                  </button>
                ))}
                <span className="ml-2 text-sm font-semibold tabular-nums">{rating}/5</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="review-comment">Commentaire (optionnel)</Label>
              <Textarea
                id="review-comment"
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Qualité de l'article, rapidité, échanges..."
              />
            </div>

            <div className="flex items-start gap-2 rounded-xl bg-secondary/40 p-3 text-xs text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>Seules les personnes qui ont acheté l'article peuvent donner un avis.</span>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReviewSub(null)}
                disabled={reviewing}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={reviewing}>
                {reviewing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Publication
                  </>
                ) : (
                  'Envoyer mon avis'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
