'use client'

import Link from 'next/link'
import Image from 'next/image'
import { Minus, Plus, Trash2, ShoppingBag, Tag } from '@/components/icons'
import { toast } from 'sonner'
import { RefusedLines } from '@/components/shop/refused-lines'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useCart, selectSubtotalMinor, selectItemCount, type CartLineItem, lineKey } from '@/stores/cart'
import { formatMinor } from '@/lib/v2/money'

export function CartDrawer() {
  const isOpen = useCart((s) => s.isOpen)
  const close = useCart((s) => s.close)
  const open = useCart((s) => s.open)
  const items = useCart((s) => s.items)
  const currency = useCart((s) => s.currency)
  const loading = useCart((s) => s.loading)
  const increment = useCart((s) => s.increment)
  const decrement = useCart((s) => s.decrement)
  const removeItem = useCart((s) => s.removeItem)
  const subtotalMinor = useCart(selectSubtotalMinor)
  const count = useCart(selectItemCount)

  async function handleAction(fn: () => Promise<void>) {
    try {
      await fn()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Opération impossible.')
    }
  }

  return (
    <Sheet open={isOpen} onOpenChange={(o) => (o ? open() : close())}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle className="font-display text-lg">
            Votre panier {count > 0 && <span className="text-muted-foreground">({count})</span>}
          </SheetTitle>
        </SheetHeader>
        <RefusedLines className="mx-5 mt-4" />

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-primary">
              <ShoppingBag className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <p className="font-display text-lg font-semibold">Votre panier est vide</p>
            <p className="max-w-xs text-sm text-muted-foreground">
              Parcourez le catalogue et ajoutez les articles qui vous plaisent.
            </p>
            <Button asChild className="mt-2" onClick={close}>
              <Link href="/catalogue">Parcourir le catalogue</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-4">
              <ul className="flex flex-col gap-4">
                {items.map((item: CartLineItem) => (
                  <li key={lineKey(item)} className="flex gap-3">
                    <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border bg-secondary">
                      {item.thumbnail ? (
                        <Image
                          src={item.thumbnail}
                          alt={item.title}
                          fill
                          className="object-cover"
                          sizes="80px"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-muted-foreground">
                          <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <Link
                        href={`/produit/${encodeURIComponent(item.slug || item.listingId)}`}
                        onClick={close}
                        className="line-clamp-2 text-sm font-medium hover:text-primary"
                      >
                        {item.title}
                      </Link>
                      {item.variantLabel && (
                        <p className="mt-0.5 text-xs text-muted-foreground">{item.variantLabel}</p>
                      )}
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-semibold text-primary tabular-nums">
                          {formatMinor(item.unitPriceMinor, item.currency)}
                        </p>
                        {item.quantityPriceApplied && (
                          <span className="text-xs font-medium text-accent">Prix par quantité</span>
                        )}
                        {item.offerApplied && (
                          <Badge
                            variant="outline"
                            className="border-emerald-500/20 bg-emerald-500/10 px-1.5 py-0 text-[10px] text-emerald-700 dark:text-emerald-400"
                          >
                            <Tag className="mr-1 h-2.5 w-2.5" aria-hidden="true" />
                            Prix négocié appliqué
                          </Badge>
                        )}
                      </div>
                      <div className="mt-auto flex items-center justify-between pt-2">
                        <div className="flex items-center rounded-lg border">
                          <button
                            type="button"
                            disabled={loading}
                            aria-label="Réduire la quantité"
                            className="flex h-8 w-8 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40"
                            onClick={() => handleAction(() => decrement(item))}
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <span className="w-8 text-center text-sm font-medium tabular-nums">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            disabled={
                              loading ||
                              (item.stockQty !== undefined && item.qty >= item.stockQty)
                            }
                            aria-label="Augmenter la quantité"
                            className="flex h-8 w-8 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40"
                            onClick={() => handleAction(() => increment(item))}
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                            {formatMinor(item.lineTotalMinor, item.currency)}
                          </span>
                          <button
                            type="button"
                            disabled={loading}
                            aria-label="Retirer du panier"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-40"
                            onClick={() => handleAction(() => removeItem(item))}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <SheetFooter className="gap-3 border-t px-5 py-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Sous-total</span>
                <span className="font-display text-lg font-bold tabular-nums">
                  {formatMinor(subtotalMinor, currency)}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Les frais de livraison s'ajoutent à l'étape suivante.
              </p>
              <Button asChild size="lg" className="w-full" onClick={close}>
                <Link href="/checkout">Passer la commande</Link>
              </Button>
              <Button asChild variant="outline" className="w-full" onClick={close}>
                <Link href="/panier">Voir le panier</Link>
              </Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
