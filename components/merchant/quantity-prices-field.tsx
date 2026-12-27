'use client'

import { Plus, Trash2 } from '@/components/icons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getCurrencyScale, minorToMajorInput, parseMajorToMinor } from '@/lib/v2/money'
import type { CurrencyCode, QuantityPrice } from '@/lib/v2/types'

const MAX_PRICES = 4

export interface QuantityPriceDraft {
  key: number
  from: string
  price: string
}

let lastKey = 0
const emptyPrice = (): QuantityPriceDraft => ({ key: (lastKey += 1), from: '', price: '' })

export const toQuantityPriceDrafts = (prices: QuantityPrice[] | null, currency: CurrencyCode): QuantityPriceDraft[] =>
  (prices ?? []).map((p) => ({
    key: (lastKey += 1),
    from: String(p.min_qty),
    price: minorToMajorInput(p.price_minor, currency),
  }))

/** Reads the typed prices, or throws a message for the seller. */
export function parseQuantityPrices(drafts: QuantityPriceDraft[], unitPrice: number, currency: CurrencyCode): QuantityPrice[] {
  const prices = drafts
    .map((d) => {
      const from = Number(d.from.trim())
      if (!/^\d+$/.test(d.from.trim()) || from < 2 || from > 1000) {
        throw new Error('Un prix par quantité commence entre 2 et 1000 articles.')
      }
      return { min_qty: from, price_minor: parseMajorToMinor(d.price, currency) }
    })
    .sort((a, b) => a.min_qty - b.min_qty)
  prices.forEach((p, i) => {
    if (p.price_minor < 1) throw new Error('Indiquez le prix de chaque quantité.')
    const before = prices[i - 1]
    if (before?.min_qty === p.min_qty) throw new Error(`Deux prix commencent à ${p.min_qty} articles.`)
    if (p.price_minor >= (before?.price_minor ?? unitPrice)) {
      throw new Error(`À partir de ${p.min_qty} articles, l'unité doit coûter moins cher qu'avant.`)
    }
  })
  return prices
}

/** What one item costs when the buyer takes several. */
export function QuantityPricesField({
  prices,
  currency,
  onChange,
}: {
  prices: QuantityPriceDraft[]
  currency: CurrencyCode
  onChange: (prices: QuantityPriceDraft[]) => void
}) {
  const change = (key: number, patch: Partial<QuantityPriceDraft>) =>
    onChange(prices.map((p) => (p.key === key ? { ...p, ...patch } : p)))

  if (prices.length === 0) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <p className="text-sm text-muted-foreground">Moins cher quand on en prend plusieurs ?</p>
        <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => onChange([emptyPrice()])}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Ajouter un prix par quantité
        </Button>
      </div>
    )
  }

  return (
    <fieldset className="space-y-3 border-t border-border pt-4">
      <legend className="sr-only">Prix par quantité</legend>
      <div>
        <p className="text-sm font-medium text-foreground">Prix par quantité</p>
        <p className="text-xs text-muted-foreground">
          Il s&apos;applique tout seul à la commande. Toutes les options comptent ensemble.
        </p>
      </div>
      <div className="grid grid-cols-[7rem_1fr_2.25rem] gap-2 text-xs text-muted-foreground" aria-hidden="true">
        <span>À partir de</span>
        <span>Prix de l&apos;unité ({currency})</span>
      </div>
      <ul className="space-y-2">
        {prices.map((p, i) => (
          <li key={p.key} className="grid grid-cols-[7rem_1fr_2.25rem] items-center gap-2">
            <Input
              value={p.from}
              onChange={(e) => change(p.key, { from: e.target.value })}
              inputMode="numeric"
              placeholder={i === 0 ? '10' : ''}
              aria-label={`Prix ${i + 1} : à partir de combien d'articles`}
              className="tabular-nums"
            />
            <Input
              value={p.price}
              onChange={(e) => change(p.key, { price: e.target.value })}
              inputMode={getCurrencyScale(currency) === 0 ? 'numeric' : 'decimal'}
              aria-label={`Prix ${i + 1} : prix de l'unité`}
              className="tabular-nums"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Retirer le prix ${i + 1}`}
              onClick={() => onChange(prices.filter((x) => x.key !== p.key))}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
      {prices.length < MAX_PRICES && (
        <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => onChange([...prices, emptyPrice()])}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Ajouter un prix
        </Button>
      )}
    </fieldset>
  )
}
