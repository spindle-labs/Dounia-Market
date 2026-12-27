import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { v2Cart, V2ApiError } from '@/lib/v2/client'
import { DEFAULT_CURRENCY, multiplyMinor, sumMinor } from '@/lib/v2/money'
import { unitPriceFor } from '@/lib/v2/prices'
import type { CartView, CurrencyCode, QuantityPrice } from '@/lib/v2/types'

/** What tells two lines apart: the listing and the chosen option. */
export interface CartLineKey {
  listingId: string
  variantId?: string
}

export const sameLine = (a: CartLineKey, b: CartLineKey) =>
  a.listingId === b.listingId && a.variantId === b.variantId

export const lineKey = (line: CartLineKey) => `${line.listingId}:${line.variantId ?? ''}`

export interface CartLineItem extends CartLineKey {
  variantLabel?: string
  sellerId?: string
  sellerName?: string
  storeId?: string
  title: string
  slug?: string
  thumbnail?: string
  currency: CurrencyCode
  listPriceMinor: number
  unitPriceMinor: number
  qty: number
  lineTotalMinor: number
  stockQty?: number
  listingStatus?: string
  offerApplied: boolean
  offerId?: string
  quantityPriceApplied?: boolean
  /** Only before signing in: the server applies them to the account's cart. */
  quantityPrices?: QuantityPrice[]
}

export interface AddCartLineInput extends CartLineKey {
  variantLabel?: string
  sellerId?: string
  sellerName?: string
  storeId?: string
  title: string
  slug?: string
  thumbnail?: string
  currency?: CurrencyCode
  listPriceMinor?: number
  unitPriceMinor: number
  quantityPrices?: QuantityPrice[]
  stockQty?: number
  listingStatus?: string
}

/** An article chosen before signing in that the account's cart did not accept. */
export interface RefusedLine {
  title: string
  reason: string
}

interface CartState {
  mode: 'guest' | 'server'
  cartId: string | null
  items: CartLineItem[]
  currency: CurrencyCode
  subtotalMinor: number
  isOpen: boolean
  loading: boolean
  error: string | null
  refused: RefusedLine[]
  dismissRefused: () => void
  syncWithServer: (authenticated: boolean) => Promise<void>
  refresh: () => Promise<void>
  resetToGuest: () => void
  addItem: (item: AddCartLineInput, qty?: number) => Promise<void>
  setQty: (line: CartLineKey, qty: number) => Promise<void>
  increment: (line: CartLineKey) => Promise<void>
  decrement: (line: CartLineKey) => Promise<void>
  removeItem: (line: CartLineKey) => Promise<void>
  clear: () => Promise<void>
  open: () => void
  close: () => void
  toggle: () => void
}

function mapServerCart(view: CartView) {
  const items: CartLineItem[] = (view.items ?? []).map((item) => {
    return {
      listingId: item.listing_id,
      variantId: item.variant_id,
      variantLabel: item.variant_label,
      sellerId: item.seller_id,
      sellerName: item.seller_name,
      storeId: item.store_id,
      title: item.title,
      slug: item.slug,
      thumbnail: item.photo_url,
      currency: item.currency,
      listPriceMinor: item.list_price_minor,
      unitPriceMinor: item.unit_price_minor,
      qty: item.qty,
      lineTotalMinor: item.line_total_minor,
      stockQty: item.stock_qty,
      listingStatus: item.listing_status,
      offerApplied: item.offer_applied,
      offerId: item.offer_id,
      quantityPriceApplied: item.quantity_price_applied,
    }
  })

  return {
    cartId: view.id,
    items,
    currency: view.currency ?? items[0]?.currency ?? DEFAULT_CURRENCY,
    subtotalMinor: view.subtotal_minor,
  }
}

function computeGuestSubtotal(items: CartLineItem[]): number {
  return sumMinor(items.map((item) => item.lineTotalMinor))
}

/** Prices a cart that is not saved yet. As on the server, all the options of an article count together. */
function priceGuestLines(items: CartLineItem[]): CartLineItem[] {
  return items.map((item) => {
    const together = items.reduce((sum, i) => (i.listingId === item.listingId ? sum + i.qty : sum), 0)
    const unitPriceMinor = unitPriceFor(item.listPriceMinor, item.quantityPrices, together)
    return {
      ...item,
      unitPriceMinor,
      quantityPriceApplied: unitPriceMinor < item.listPriceMinor,
      lineTotalMinor: multiplyMinor(unitPriceMinor, item.qty),
    }
  })
}

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      mode: 'guest',
      cartId: null,
      items: [],
      currency: DEFAULT_CURRENCY,
      subtotalMinor: 0,
      isOpen: false,
      loading: false,
      error: null,
      refused: [],

      dismissRefused: () => set({ refused: [] }),

      syncWithServer: async (authenticated) => {
        if (!authenticated) {
          set({ mode: 'guest', cartId: null, loading: false, error: null })
          return
        }

        const wasGuest = get().mode === 'guest'
        const guestItems = wasGuest ? [...get().items] : []
        set({ mode: 'server', loading: true, error: null })

        // Merge any guest cart lines into the server cart once on login.
        const refused: RefusedLine[] = []
        for (const { listingId, variantId, qty, title } of guestItems) {
          try {
            await v2Cart.addItem({ listing_id: listingId, variant_id: variantId, qty })
          } catch (err) {
            refused.push({ title, reason: err instanceof Error ? err.message : 'Ajout au panier impossible.' })
          }
        }
        if (refused.length > 0) set({ refused })

        try {
          const view = await v2Cart.get()
          set({
            ...mapServerCart(view),
            mode: 'server',
            loading: false,
            error: null,
          })
        } catch (err) {
          const message = err instanceof V2ApiError ? err.message : 'Impossible de synchroniser le panier.'
          set({ loading: false, error: message })
        }
      },

      refresh: async () => {
        if (get().mode !== 'server') return
        set({ loading: true, error: null })
        try {
          const view = await v2Cart.get()
          set({ ...mapServerCart(view), loading: false, error: null })
        } catch (err) {
          const message = err instanceof V2ApiError ? err.message : 'Impossible de charger le panier.'
          set({ loading: false, error: message })
        }
      },

      resetToGuest: () => {
        set({
          mode: 'guest',
          cartId: null,
          items: [],
          currency: DEFAULT_CURRENCY,
          subtotalMinor: 0,
          isOpen: false,
          loading: false,
          error: null,
          refused: [],
        })
      },

      addItem: async (input, qty = 1) => {
        const safeQty = Math.max(1, Math.trunc(qty))

        if (get().mode === 'server') {
          set({ loading: true, error: null })
          try {
            const view = await v2Cart.addItem({
              listing_id: input.listingId,
              variant_id: input.variantId,
              qty: safeQty,
            })
            set({ ...mapServerCart(view), isOpen: true, loading: false, error: null })
          } catch (err) {
            const message = err instanceof V2ApiError ? err.message : 'Ajout au panier impossible.'
            set({ loading: false, error: message })
            throw err
          }
          return
        }

        const currency = input.currency ?? get().currency ?? DEFAULT_CURRENCY
        const existing = get().items.find((i) => sameLine(i, input))
        let items: CartLineItem[]
        if (existing) {
          items = get().items.map((i) => {
            if (!sameLine(i, input)) return i
            return { ...i, qty: i.qty + safeQty, listPriceMinor: input.listPriceMinor ?? i.listPriceMinor, quantityPrices: input.quantityPrices }
          })
        } else {
          items = [
            ...get().items,
            {
              listingId: input.listingId,
              variantId: input.variantId,
              variantLabel: input.variantLabel,
              sellerId: input.sellerId,
              sellerName: input.sellerName,
              storeId: input.storeId,
              title: input.title,
              slug: input.slug,
              thumbnail: input.thumbnail,
              currency,
              listPriceMinor: input.listPriceMinor ?? input.unitPriceMinor,
              unitPriceMinor: input.unitPriceMinor,
              qty: safeQty,
              lineTotalMinor: multiplyMinor(input.unitPriceMinor, safeQty),
              stockQty: input.stockQty,
              listingStatus: input.listingStatus,
              offerApplied: false,
              quantityPrices: input.quantityPrices,
            },
          ]
        }
        items = priceGuestLines(items)

        set({
          items,
          currency: items[0]?.currency ?? currency,
          subtotalMinor: computeGuestSubtotal(items),
          isOpen: true,
          error: null,
        })
      },

      setQty: async (line, qty) => {
        const safeQty = Math.trunc(qty)
        if (safeQty <= 0) {
          await get().removeItem(line)
          return
        }

        if (get().mode === 'server') {
          set({ loading: true, error: null })
          try {
            const view = await v2Cart.updateItem(line.listingId, line.variantId, { qty: safeQty })
            set({ ...mapServerCart(view), loading: false, error: null })
          } catch (err) {
            const message = err instanceof V2ApiError ? err.message : 'Mise à jour du panier impossible.'
            set({ loading: false, error: message })
            throw err
          }
          return
        }

        const items = priceGuestLines(get().items.map((i) => (sameLine(i, line) ? { ...i, qty: safeQty } : i)))
        set({ items, subtotalMinor: computeGuestSubtotal(items), error: null })
      },

      increment: async (line) => {
        const item = get().items.find((i) => sameLine(i, line))
        if (!item) return
        await get().setQty(line, item.qty + 1)
      },

      decrement: async (line) => {
        const item = get().items.find((i) => sameLine(i, line))
        if (!item) return
        if (item.qty <= 1) {
          await get().removeItem(line)
          return
        }
        await get().setQty(line, item.qty - 1)
      },

      removeItem: async (line) => {

        if (get().mode === 'server') {
          set({ loading: true, error: null })
          try {
            const view = await v2Cart.removeItem(line.listingId, line.variantId)
            set({ ...mapServerCart(view), loading: false, error: null })
          } catch (err) {
            const message = err instanceof V2ApiError ? err.message : 'Suppression impossible.'
            set({ loading: false, error: message })
            throw err
          }
          return
        }

        const items = priceGuestLines(get().items.filter((i) => !sameLine(i, line)))
        set({
          items,
          currency: items[0]?.currency ?? get().currency,
          subtotalMinor: computeGuestSubtotal(items),
          error: null,
        })
      },

      clear: async () => {
        if (get().mode === 'server') {
          const lines = get().items
          set({ loading: true, error: null })
          try {
            let lastView: CartView | null = null
            for (const line of lines) {
              lastView = await v2Cart.removeItem(line.listingId, line.variantId)
            }
            if (lastView) {
              set({ ...mapServerCart(lastView), loading: false, error: null })
            } else {
              set({ items: [], subtotalMinor: 0, loading: false, error: null })
            }
          } catch (err) {
            const message = err instanceof V2ApiError ? err.message : 'Impossible de vider le panier.'
            set({ loading: false, error: message })
          }
          return
        }

        set({ items: [], subtotalMinor: 0, error: null })
      },

      open: () => set({ isOpen: true }),
      close: () => set({ isOpen: false }),
      toggle: () => set({ isOpen: !get().isOpen }),
    }),
    {
      name: 'dounia_market_cart_v2',
      partialize: (s) => ({
        items: s.mode === 'guest' ? s.items : [],
        currency: s.currency,
        // Signing in reloads the page: the visitor must still find this on the next one.
        refused: s.refused,
        subtotalMinor: s.mode === 'guest' ? s.subtotalMinor : 0,
      }),
    },
  ),
)

export const selectItemCount = (s: CartState) => s.items.reduce((sum, item) => sum + item.qty, 0)
export const selectSubtotalMinor = (s: CartState) => s.subtotalMinor
