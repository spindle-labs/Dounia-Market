'use client'

import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Bell, Check } from '@/components/icons'
import { toast } from 'sonner'
import type { FollowedSeller } from '@/lib/v2/types'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useAuth } from '@/stores/auth'
import { useFollows } from '@/stores/follows'

/** Follows a shop: its new listings arrive in the notifications, once a day at most. */
export function FollowButton({
  seller,
  onChange,
  className,
}: {
  seller: Omit<FollowedSeller, 'followed_at'>
  onChange?: (following: boolean) => void
  className?: string
}) {
  const router = useRouter()
  const pathname = usePathname()
  const status = useAuth((s) => s.status)
  const userId = useAuth((s) => s.user?.id)
  const load = useFollows((s) => s.load)
  const follow = useFollows((s) => s.follow)
  const unfollow = useFollows((s) => s.unfollow)
  const following = useFollows((s) => s.userId === userId && s.sellers.some((x) => x.seller_id === seller.seller_id))
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!userId) return
    // Without the list the button still follows: doing it twice changes nothing.
    load(userId).catch((err) => console.error('followed sellers', err))
  }, [userId, load])

  if (userId === seller.seller_id) return null

  async function toggle() {
    if (status !== 'authenticated') {
      router.push(`/auth/login?next=${encodeURIComponent(pathname)}`)
      return
    }
    setBusy(true)
    try {
      if (following) {
        await unfollow(seller.seller_id)
      } else {
        await follow({ ...seller, followed_at: new Date().toISOString() })
        toast.success('Boutique suivie', { description: 'Vous serez averti de ses nouvelles annonces.' })
      }
      onChange?.(!following)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action impossible.')
    } finally {
      setBusy(false)
    }
  }

  const Icon = following ? Check : Bell
  return (
    <Button
      type="button"
      variant="outline"
      onClick={toggle}
      disabled={busy}
      aria-pressed={following}
      className={cn(
        'h-10 rounded-full border-0 px-4 text-[13px] font-medium shadow-xs',
        following ? 'bg-accent/12 text-accent hover:bg-accent/20' : 'bg-white hover:bg-white/80',
        className,
      )}
    >
      <Icon size={15} aria-hidden="true" />
      {following ? 'Suivie' : 'Suivre'}
    </Button>
  )
}
