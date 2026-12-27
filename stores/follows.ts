import { create } from 'zustand'
import { v2Trust } from '@/lib/v2/client'
import type { FollowedSeller } from '@/lib/v2/types'

interface FollowsState {
  /** Whose list this is. Null until it is read. */
  userId: string | null
  sellers: FollowedSeller[]
  load: (userId: string, again?: boolean) => Promise<void>
  follow: (seller: FollowedSeller) => Promise<void>
  unfollow: (sellerId: string) => Promise<void>
}

let reading: Promise<void> | null = null

export const useFollows = create<FollowsState>()((set, get) => ({
  userId: null,
  sellers: [],

  load: async (userId, again = false) => {
    if (get().userId === userId && !again) return
    reading ??= v2Trust
      .listFollowedSellers()
      .then((res) => set({ userId, sellers: res.sellers ?? [] }))
      .finally(() => {
        reading = null
      })
    await reading
  },

  follow: async (seller) => {
    await v2Trust.followSeller(seller.seller_id)
    set((s) => ({ sellers: [seller, ...s.sellers.filter((x) => x.seller_id !== seller.seller_id)] }))
  },

  unfollow: async (sellerId) => {
    await v2Trust.unfollowSeller(sellerId)
    set((s) => ({ sellers: s.sellers.filter((x) => x.seller_id !== sellerId) }))
  },
}))
