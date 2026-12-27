'use client'

import Link from 'next/link'
import Image from 'next/image'
import {
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Trash2,
} from '@/components/icons'
import { toast } from 'sonner'
import { formatMinor } from '@/lib/v2/money'
import { useCart, selectSubtotalMinor, type CartLineItem, lineKey } from '@/stores/cart'
import { Badge } from '@/components/ui/badge'
import { RefusedLines } from '@/components/shop/refused-lines'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'

export default function CartPage() {
  const items = useCart((s) => s.items)
  const currency = useCart((s) => s.currency)
  const loading = useCart((s) => s.loading)
  const increment = useCart((s) => s.increment)
  const decrement = useCart((s) => s.decrement)
  const removeItem = useCart((s) => s.removeItem)
  const subtotalMinor = useCart(selectSubtotalMinor)

  async function handleAction(fn: () => Promise<void>) {
    try {
      await fn()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Opération impossible.')
    }
  }

  if (items.length === 0) {
    return (
      <div className="container-page py-10 md:py-14">
        <h1 className="font-display text-3xl font-bold tracking-tight md:text-4xl">
          Votre panier
        </h1>
        <RefusedLines className="mt-6" />
        <div className="mt-8 flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-20 text-center shadow-soft">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary/60 text-muted-foreground">
            <ShoppingCart className="h-7 w-7" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <h2 className="mt-5 font-display text-xl font-bold tracking-tight">
            Votre panier est vide
          </h2>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            Parcourez le catalogue et ajoutez les articles qui vous plaisent.
          </p>
          <Button asChild className="mt-6">
            <Link href="/catalogue">Découvrir le catalogue</Link>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="container-page py-10 md:py-14">
      <h1 className="font-display text-3xl font-bold tracking-tight md:text-4xl">
        Votre panier
      </h1>
      <p className="mt-2 text-muted-foreground">
        {items.length} article{items.length > 1 ? 's' : ''} dans votre panier.
      </p>
      <RefusedLines className="mt-5" />

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <ul className="space-y-4">
          {items.map((item: CartLineItem) => (
            <li
              key={lineKey(item)}
              className="flex gap-4 rounded-2xl border border-border bg-card p-4 shadow-soft"
            >
              <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-secondary/40">
                {item.thumbnail ? (
                  <Image
                    src={item.thumbnail}
                    alt={item.title}
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-muted-foreground">
                    <ShoppingBag className="h-6 w-6" strokeWidth={1.25} aria-hidden="true" />
                  </div>
                )}
              </div>

              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/produit/${encodeURIComponent(item.slug || item.listingId)}`}
                      className="line-clamp-2 font-medium leading-snug hover:text-primary"
                    >
                      {item.title}
                    </Link>
                    {(item.variantLabel || item.sellerName) && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {[item.variantLabel, item.sellerName && `Vendu par ${item.sellerName}`]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="tabular-nums">
                        {formatMinor(item.unitPriceMinor, item.currency)} l'unité
                      </span>
                      {item.quantityPriceApplied && <span className="font-medium text-accent">Prix par quantité</span>}
                      {item.offerApplied && (
                        <Badge
                          variant="outline"
                          className="border-emerald-500/20 bg-emerald-500/10 text-[10px] text-emerald-700 dark:text-emerald-400"
                        >
                          <Tag className="mr-1 h-2.5 w-2.5" aria-hidden="true" />
                          Prix négocié appliqué
                        </Badge>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleAction(() => removeItem(item))}
                    aria-label={`Retirer ${item.title}`}
                    className="shrink-0 text-muted-foreground transition-colors hover:text-destructive disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-auto flex items-center justify-between pt-3">
                  <div className="flex items-center rounded-full border border-border">
                    <button
                      type="button"
                      disabled={loading}
                      aria-label="Diminuer la quantité"
                      onClick={() => handleAction(() => decrement(item))}
                      className="flex h-8 w-8 items-center justify-center rounded-l-full text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
                    >
                      <Minus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <span className="w-8 text-center text-sm font-semibold tabular-nums">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      disabled={
                        loading || (item.stockQty !== undefined && item.qty >= item.stockQty)
                      }
                      aria-label="Augmenter la quantité"
                      onClick={() => handleAction(() => increment(item))}
                      className="flex h-8 w-8 items-center justify-center rounded-r-full text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                  <span className="font-display font-bold tabular-nums">
                    {formatMinor(item.lineTotalMinor, item.currency)}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="font-display text-lg font-bold tracking-tight">Récapitulatif</h2>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Sous-total</span>
                <span className="font-medium tabular-nums">
                  {formatMinor(subtotalMinor, currency)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Livraison</span>
                <span className="text-muted-foreground">Calculée à l'étape suivante</span>
              </div>
            </div>
            <Separator className="my-4" />
            <div className="flex items-center justify-between">
              <span className="font-medium">Total hors livraison</span>
              <span className="font-display text-xl font-bold tabular-nums">
                {formatMinor(subtotalMinor, currency)}
              </span>
            </div>
            <Button
              asChild
              size="lg"
              className="mt-6 w-full bg-accent text-accent-foreground hover:bg-accent/90"
            >
              <Link href="/checkout">
                Passer la commande
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="ghost" className="mt-2 w-full">
              <Link href="/catalogue">Continuer mes achats</Link>
            </Button>
          </div>
        </aside>
      </div>
    </div>
  )
}
