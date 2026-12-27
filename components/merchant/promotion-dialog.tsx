'use client'

import { useState } from 'react'
import { Loader2 } from '@/components/icons'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { RadioGroup, RadioGroupChip } from '@/components/ui/radio-group'
import { v2Catalog } from '@/lib/v2/client'
import { formatMinor, isZeroDecimalCurrency } from '@/lib/v2/money'
import { promotionEnd, reduction } from '@/lib/v2/prices'
import type { CurrencyCode, Listing, ListingSummary } from '@/lib/v2/types'

const PERCENTS = [10, 15, 20, 30, 50]
const DURATIONS = [
  { hours: 24, label: '1 jour' },
  { hours: 72, label: '3 jours' },
  { hours: 168, label: '1 semaine' },
  { hours: 336, label: '2 semaines' },
]

/** The reduced price, without a coin nobody has: francs go by 5. */
function reducedPrice(full: number, percent: number, currency: CurrencyCode): number {
  const price = Math.floor((full * (100 - percent)) / 100)
  return isZeroDecimalCurrency(currency) && price >= 100 ? price - (price % 5) : price
}

export function PromotionDialog({
  listing,
  onClose,
  onSaved,
}: {
  listing: ListingSummary | null
  onClose: () => void
  onSaved: (listing: Listing) => void
}) {
  return (
    <Dialog open={Boolean(listing)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        {listing && <PromotionForm key={listing.id} listing={listing} onClose={onClose} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  )
}

function PromotionForm({
  listing,
  onClose,
  onSaved,
}: {
  listing: ListingSummary
  onClose: () => void
  onSaved: (listing: Listing) => void
}) {
  const running = reduction(listing)
  const full = listing.regular_price_minor ?? listing.price_minor
  const [percent, setPercent] = useState(PERCENTS.includes(running ?? 0) ? running! : 20)
  const [hours, setHours] = useState(168)
  const [saving, setSaving] = useState(false)
  const price = reducedPrice(full, percent, listing.currency)

  async function save(action: () => Promise<Listing>, message: string) {
    setSaving(true)
    try {
      onSaved(await action())
      toast.success(message)
      onClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Promotion impossible.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void save(
          () =>
            v2Catalog.startPromotion(listing.id, {
              price_minor: price,
              ends_at: new Date(Date.now() + hours * 3_600_000).toISOString(),
            }),
          'Promotion lancée',
        )
      }}
      className="space-y-5"
    >
      <DialogHeader>
        <DialogTitle className="font-display">Promotion</DialogTitle>
        <DialogDescription>
          {running !== null && listing.promo_ends_at
            ? `${listing.title} : -${running} % jusqu'au ${promotionEnd(listing.promo_ends_at)}.`
            : `${listing.title}. Les acheteurs verront le prix normal barré.`}
        </DialogDescription>
      </DialogHeader>

      <div>
        <p id="promo-percent" className="text-sm font-medium">
          Réduction
        </p>
        <RadioGroup
          value={String(percent)}
          onValueChange={(v) => setPercent(Number(v))}
          aria-labelledby="promo-percent"
          className="mt-2 flex flex-wrap gap-2"
        >
          {PERCENTS.map((p) => (
            <RadioGroupChip key={p} value={String(p)} className="font-mono tabular-nums">
              -{p} %
            </RadioGroupChip>
          ))}
        </RadioGroup>
      </div>

      <div>
        <p id="promo-duration" className="text-sm font-medium">
          Durée
        </p>
        <RadioGroup
          value={String(hours)}
          onValueChange={(v) => setHours(Number(v))}
          aria-labelledby="promo-duration"
          className="mt-2 flex flex-wrap gap-2"
        >
          {DURATIONS.map((d) => (
            <RadioGroupChip key={d.hours} value={String(d.hours)}>
              {d.label}
            </RadioGroupChip>
          ))}
        </RadioGroup>
      </div>

      <p className="flex flex-wrap items-baseline gap-x-3 border-t border-border pt-4 font-mono tabular-nums">
        <span className="text-2xl font-semibold">{formatMinor(price, listing.currency)}</span>
        <s className="text-sm text-muted-foreground">{formatMinor(full, listing.currency)}</s>
      </p>

      <DialogFooter>
        {running !== null && (
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            className="text-destructive hover:text-destructive sm:mr-auto"
            onClick={() => void save(() => v2Catalog.endPromotion(listing.id), 'Promotion arrêtée')}
          >
            Arrêter
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          Annuler
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {running !== null ? 'Changer la promotion' : 'Lancer la promotion'}
        </Button>
      </DialogFooter>
    </form>
  )
}
