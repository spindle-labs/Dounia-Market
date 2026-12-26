'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Loader2, Minus, Plus, Undo2 } from '@/components/icons'
import { toast } from 'sonner'
import { v2Returns } from '@/lib/v2/client'
import { formatMinor } from '@/lib/v2/money'
import { RETURN_REASONS, RETURN_REASON_LABELS, formatDateFr } from '@/components/shop/v2-labels'
import type { ReturnReason, Suborder } from '@/lib/v2/types'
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
import { RadioGroup, RadioGroupChip } from '@/components/ui/radio-group'
import { Textarea } from '@/components/ui/textarea'

interface Props {
  sub: Suborder
  cash: boolean
  onChange: () => void | Promise<void>
}

/** What the buyer sees about sending items back: the request in progress, or the way to make one. */
export function ReturnPanel({ sub, cash, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const [withdrawing, setWithdrawing] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const current = sub.return
  const amount = current ? formatMinor(current.amount_minor, sub.currency) : ''

  async function withdraw() {
    if (!current) return
    setCancelling(true)
    try {
      await v2Returns.cancel(current.id)
      setWithdrawing(false)
      toast.success('Votre demande de retour est retirée.')
      await onChange()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Annulation impossible.')
    } finally {
      setCancelling(false)
    }
  }

  const state: Record<string, { title: string; text: React.ReactNode }> = {
    requested: {
      title: 'Retour demandé',
      text: "Le vendeur a reçu votre demande. Gardez l'article tant qu'il n'a pas répondu.",
    },
    accepted: {
      title: 'Retour accepté',
      text: (
        <>
          Convenez avec le vendeur, dans la{' '}
          <Link href="/messages" className="font-medium text-foreground underline underline-offset-4">
            messagerie
          </Link>
          , de la façon de lui rendre l'article.{' '}
          {cash
            ? `Il vous rend ${amount} en espèces quand il l'a récupéré.`
            : `${amount} sont mis de côté et vous seront remboursés dès qu'il l'a récupéré.`}
        </>
      ),
    },
    refused: {
      title: 'Retour refusé',
      text: (
        <>
          {current?.note && <>Réponse du vendeur : {current.note} </>}
          Si vous n'êtes pas d'accord,{' '}
          <Link href="/contact" className="font-medium text-foreground underline underline-offset-4">
            écrivez-nous
          </Link>{' '}
          avec le numéro de votre commande.
        </>
      ),
    },
    refunded: {
      title: 'Retour terminé',
      text: cash
        ? `Le vendeur confirme vous avoir rendu ${amount} en espèces.`
        : `Le vendeur a récupéré l'article. Notre équipe vous envoie ${amount}.`,
    },
    cancelled: {
      title: 'Retour annulé',
      text: current?.note ? `Explication : ${current.note}` : "Aucun remboursement n'est en cours.",
    },
  }

  if (!current && !sub.returnable_until) return null
  const shown = current && state[current.status]

  return (
    <div className="border-t border-border pt-4">
      {current && shown && (
        <div role="status">
          <p className="flex items-center gap-2 font-semibold">
            <Undo2 className="h-4 w-4 text-primary" aria-hidden="true" />
            {shown.title}
          </p>
          <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-muted-foreground">{shown.text}</p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Articles</dt>
            <dd className="min-w-0 break-words">
              {(current.items ?? []).map((it) => `${it.title_snapshot} × ${it.qty}`).join(', ')}
            </dd>
            <dt className="text-muted-foreground">Motif</dt>
            <dd className="min-w-0 break-words">
              {RETURN_REASON_LABELS[current.reason] ?? current.reason} : {current.details}
            </dd>
            <dt className="text-muted-foreground">Montant</dt>
            <dd className="font-semibold tabular-nums">{amount}</dd>
          </dl>
          {(current.status === 'requested' || current.status === 'accepted') && (
            <Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => setWithdrawing(true)}>
              Retirer ma demande
            </Button>
          )}
        </div>
      )}
      {sub.returnable_until && (
        <div className={current ? 'mt-4' : 'flex flex-wrap items-center justify-between gap-3'}>
          <p className="text-sm text-muted-foreground">
            Retour possible jusqu'au {formatDateFr(sub.returnable_until, true)}.
          </p>
          <Button type="button" variant="outline" size="sm" className={current ? 'mt-2' : ''} onClick={() => setOpen(true)}>
            <Undo2 className="h-4 w-4" aria-hidden="true" />
            Demander un retour
          </Button>
        </div>
      )}
      <Dialog open={withdrawing} onOpenChange={(o) => !cancelling && setWithdrawing(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Retirer votre demande de retour ?</DialogTitle>
            <DialogDescription>
              Vous gardez l'article et {amount} ne vous seront pas remboursés.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setWithdrawing(false)} disabled={cancelling}>
              Garder ma demande
            </Button>
            <Button type="button" variant="destructive" onClick={withdraw} disabled={cancelling}>
              {cancelling && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Retirer ma demande
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ReturnDialog key={String(open)} sub={sub} open={open} onOpenChange={setOpen} onSent={onChange} />
    </div>
  )
}

function ReturnDialog({
  sub,
  open,
  onOpenChange,
  onSent,
}: {
  sub: Suborder
  open: boolean
  onOpenChange: (open: boolean) => void
  onSent: () => void | Promise<void>
}) {
  const items = sub.items ?? []
  const [quantities, setQuantities] = useState<Record<string, number>>(
    items.length === 1 ? { [items[0].id]: items[0].qty } : {},
  )
  const [reason, setReason] = useState<ReturnReason | ''>('')
  const [details, setDetails] = useState('')
  const [sending, setSending] = useState(false)

  const lines = items.filter((it) => quantities[it.id] > 0)
  const everything = items.every((it) => quantities[it.id] === it.qty)
  const goods = lines.reduce((sum, it) => sum + it.unit_price_minor * quantities[it.id], 0)
  const withDelivery = everything && reason !== '' && reason !== 'changed_mind' && sub.shipping_minor > 0
  const ready = lines.length > 0 && reason !== '' && details.trim().length >= 10

  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (!ready) return
    setSending(true)
    try {
      await v2Returns.request({
        suborder_id: sub.id,
        reason,
        details: details.trim(),
        items: lines.map((it) => ({ order_item_id: it.id, qty: quantities[it.id] })),
      })
      toast.success('Demande envoyée au vendeur.')
      onOpenChange(false)
      await onSent()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Envoi impossible.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Demander un retour</DialogTitle>
          <DialogDescription>
            Le vendeur accepte ou refuse. Ne lui rendez rien avant sa réponse.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={send} className="space-y-5">
          <fieldset>
            <legend className="text-sm font-medium">Articles à rendre</legend>
            <ul className="mt-2 divide-y divide-border border-y border-border">
              {items.map((it) => {
                const qty = quantities[it.id] ?? 0
                const set = (n: number) => setQuantities((prev) => ({ ...prev, [it.id]: n }))
                return (
                  <li key={it.id} className="flex min-h-12 items-center justify-between gap-3 py-2">
                    <label className="flex min-w-0 cursor-pointer items-start gap-2.5 text-sm">
                      <Checkbox
                        checked={qty > 0}
                        onCheckedChange={(v) => set(v === true ? it.qty : 0)}
                        className="mt-0.5"
                      />
                      <span className="min-w-0 break-words">{it.title_snapshot}</span>
                    </label>
                    {it.qty > 1 && qty > 0 && (
                      <div className="flex shrink-0 items-center gap-1">
                        <Button type="button" variant="outline" size="icon" className="h-8 w-8" aria-label={`Rendre un exemplaire de moins de ${it.title_snapshot}`} disabled={qty <= 1} onClick={() => set(qty - 1)}>
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <span className="w-14 text-center text-sm tabular-nums">
                          {qty} sur {it.qty}
                        </span>
                        <Button type="button" variant="outline" size="icon" className="h-8 w-8" aria-label={`Rendre un exemplaire de plus de ${it.title_snapshot}`} disabled={qty >= it.qty} onClick={() => set(qty + 1)}>
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </fieldset>

          <div className="space-y-2">
            <Label id="return-reason">Motif</Label>
            <RadioGroup
              aria-labelledby="return-reason"
              value={reason}
              onValueChange={(v) => setReason(v as ReturnReason)}
              className="flex flex-wrap gap-2"
            >
              {RETURN_REASONS.map((r) => (
                <RadioGroupChip key={r.value} value={r.value}>
                  {r.label}
                </RadioGroupChip>
              ))}
            </RadioGroup>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="return-details">Expliquez au vendeur</Label>
            <Textarea
              id="return-details"
              rows={3}
              maxLength={1000}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="La fermeture est cassée depuis le premier jour."
            />
          </div>

          <div className="text-sm" aria-live="polite">
            <p className="flex items-baseline justify-between gap-3">
              <span className="text-muted-foreground">Vous récupérez</span>
              <span className="text-base font-semibold tabular-nums">
                {formatMinor(goods + (withDelivery ? sub.shipping_minor : 0), sub.currency)}
              </span>
            </p>
            {sub.shipping_minor > 0 && (
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {withDelivery
                  ? 'Livraison comprise.'
                  : 'La livraison est remboursée quand vous rendez tout et que le problème vient du vendeur.'}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={sending}>
              Fermer
            </Button>
            <Button type="submit" disabled={!ready || sending}>
              {sending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Envoyer la demande
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
