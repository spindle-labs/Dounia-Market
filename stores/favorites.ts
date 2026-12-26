import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { v2Trust, V2ApiError } from '@/lib/v2/client'
import type { FavoriteItem } from '@/lib/v2/types'

export type FavoriteToggleInput = Omit<FavoriteItem, 'created_at'> & { created_at?: string }

interface FavoritesState {
  mode: 'guest' | 'server'
  items: FavoriteItem[]
  loading: boolean
  error: string | null
  syncWithServer: (authenticated: boolean) => Promise<void>
  refresh: () => Promise<void>
  resetToGuest: () => void
  isFavorite: (listingId: string) => boolean
  add: (item: FavoriteToggleInput) => Promise<void>
  remove: (listingId: string) => Promise<void>
  toggle: (item: FavoriteToggleInput) => Promise<void>
  clear: () => void
}

export const useFavorites = create<FavoritesState>()(
  persist(
    (set, get) => ({
      mode: 'guest',
      items: [],
      loading: false,
      error: null,

      syncWithServer: async (authenticated) => {
        if (!authenticated) {
          set({ mode: 'guest', loading: false, error: null })
          return
        }

        const wasGuest = get().mode === 'guest'
        const guestItems = wasGuest ? [...get().items] : []
        set({ mode: 'server', loading: true, error: null })

        if (guestItems.length > 0) {
          for (const fav of guestItems) {
            try {
              await v2Trust.addFavorite(fav.listing_id)
            } catch {
              // Ignore listings no longer active/approved.
            }
          }
        }

        try {
          const res = await v2Trust.listFavorites({ limit: 100, offset: 0 })
          set({ items: res.favorites ?? [], mode: 'server', loading: false, error: null })
        } catch (err) {
          const message = err instanceof V2ApiError ? err.message : 'Impossible de charger les favoris.'
          set({ loading: false, error: message })
        }
      },

      refresh: async () => {
        if (get().mode !== 'server') return
        set({ loading: true, error: null })
        try {
          const res = await v2Trust.listFavorites({ limit: 100, offset: 0 })
          set({ items: res.favorites ?? [], loading: false, error: null })
        } catch (err) {
          const message = err instanceof V2ApiError ? err.message : 'Impossible de charger les favoris.'
          set({ loading: false, error: message })
        }
      },

      resetToGuest: () => set({ mode: 'guest', items: [], loading: false, error: null }),

      isFavorite: (listingId) => get().items.some((item) => item.listing_id === listingId),

      add: async (input) => {
        const previous = get().items
        if (previous.some((item) => item.listing_id === input.listing_id)) return

        const nextItem: FavoriteItem = {
          listing_id: input.listing_id,
          title: input.title,
          slug: input.slug,
          seller_name: input.seller_name,
          photo_url: input.photo_url,
          price_minor: input.price_minor,
          currency: input.currency,
          status: input.status,
          city: input.city,
          created_at: input.created_at ?? new Date().toISOString(),
        }

        set({ items: [nextItem, ...previous], error: null })

        if (get().mode === 'server') {
          try {
            await v2Trust.addFavorite(input.listing_id)
          } catch (err) {
            const message = err instanceof V2ApiError ? err.message : 'Ajout aux favoris impossible.'
            set({ items: previous, error: message })
            throw err
          }
        }
      },

      remove: async (listingId) => {
        const previous = get().items
        if (!previous.some((item) => item.listing_id === listingId)) return

        set({ items: previous.filter((item) => item.listing_id !== listingId), error: null })

        if (get().mode === 'server') {
          try {
            await v2Trust.removeFavorite(listingId)
          } catch (err) {
            const message = err instanceof V2ApiError ? err.message : 'Suppression des favoris impossible.'
            set({ items: previous, error: message })
            throw err
          }
        }
      },

      toggle: async (item) => {
        if (get().isFavorite(item.listing_id)) {
          await get().remove(item.listing_id)
        } else {
          await get().add(item)
        }
      },

      clear: () => set({ items: [], error: null }),
    }),
    {
      name: 'dounia_market_favorites_v2',
      partialize: (s) => ({
        items: s.mode === 'guest' ? s.items : [],
      }),
    },
  ),
)

export const selectFavCount = (s: FavoritesState) => s.items.length
