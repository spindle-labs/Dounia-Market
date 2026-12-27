'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from '@/components/icons'
import { toast } from 'sonner'
import { v2Chat } from '@/lib/v2/client'
import { minorToMajorInput, parseMajorToMinor } from '@/lib/v2/money'
import type { ListingDetail } from '@/lib/v2/types'
import { Button } from '@/components/ui/button'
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
import { QuantityField } from './quantity-field'

export type ContactPurpose = 'message' | 'offer'

/** Writes to the seller, or offers another price. Neither is needed to buy. */
export function ContactDialog({
  listing,
  purpose,
  maxQty,
  onClose,
}: {
  listing: ListingDetail
  purpose: ContactPurpose | null
  maxQty: number
  onClose: () => void
}) {
  const router = useRouter()
  const [message, setMessage] = useState('')
  const [amount, setAmount] = useState('')
  const [qty, setQty] = useState(1)
  const [sending, setSending] = useState(false)
  const offer = purpose === 'offer'

  async function send(e: React.FormEvent) {
    e.preventDefault()
    let amountMinor = 0
    if (offer) {
      try {
        amountMinor = parseMajorToMinor(amount, listing.currency)
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Montant invalide.')
        return
      }
      if (amountMinor <= 0) {
        toast.error('Le montant doit être supérieur à 0.')
        return
      }
    }
    setSending(true)
    try {
      const conversation = await v2Chat.startConversation({ listing_id: listing.id })
      if (message.trim()) await v2Chat.sendMessage(conversation.id, { body: message.trim(), kind: 'text' })
      if (offer) {
        await v2Chat.makeOffer(conversation.id, { amount_minor: amountMinor, currency: listing.currency, qty })
      }
      toast.success(offer ? 'Prix proposé au vendeur' : 'Message envoyé')
      router.push(`/messages?conversation=${encodeURIComponent(conversation.id)}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Impossible de contacter le vendeur.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open={Boolean(purpose)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{offer ? 'Proposer un prix' : 'Écrire au vendeur'}</DialogTitle>
          <DialogDescription>
            {offer
              ? "Si le vendeur accepte, l'article se met dans votre panier à ce prix."
              : `À propos de ${listing.title}. Les numéros et les liens sont masqués avant le paiement.`}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={send} className="space-y-4">
          {offer && (
            <div className="flex flex-wrap items-end gap-4">
              <div className="min-w-40 flex-1 space-y-1.5">
                <Label htmlFor="offer-amount">Votre prix pour un article ({listing.currency})</Label>
                <Input
                  id="offer-amount"
                  inputMode="decimal"
                  autoComplete="off"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={minorToMajorInput(listing.price_minor, listing.currency)}
                  required
                />
              </div>
              {maxQty > 1 && <QuantityField value={qty} max={maxQty} onChange={setQty} className="border border-border shadow-none" />}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="contact-message">Message{offer && ' (optionnel)'}</Label>
            <Textarea
              id="contact-message"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required={!offer}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={sending}>
              Annuler
            </Button>
            <Button type="submit" disabled={sending}>
              {sending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Envoi
                </>
              ) : (
                'Envoyer'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
