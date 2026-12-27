'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  BellNotificationsIcon,
  CheckDoubleIcon,
  CommentAddIcon,
  PriceTagIcon,
  ReviewScaleIcon,
  ShipmentIcon,
  SmsMessageIcon,
  StatusVerifiedSealIcon,
  WalletIcon,
} from '@/components/icons'
import { motion } from 'motion/react'
import { useAuth } from '@/stores/auth'
import { useNotifications } from '@/stores/notifications'
import type { AppNotification } from '@/lib/v2/types'
import { formatDateFr } from '@/components/shop/v2-labels'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

function NotificationIcon({ event, className }: { event: string; className: string }) {
  const props = { size: 18, className, 'aria-hidden': true } as const
  if (event === 'message.new') return <SmsMessageIcon {...props} />
  if (event.startsWith('question.')) return <CommentAddIcon {...props} />
  if (/^(listing|shop|search)\./.test(event)) return <PriceTagIcon {...props} />
  if (event.includes('dispute') || event === 'sale.refunded') return <ReviewScaleIcon {...props} />
  if (/^(refund|payout)\.|^admin\.pay/.test(event)) return <WalletIcon {...props} />
  if (/^seller\.|^admin\.seller/.test(event)) return <StatusVerifiedSealIcon {...props} />
  return <ShipmentIcon {...props} />
}

/** Bell and panel with the notifications saved on the server. Renders nothing for guests. */
export function NotificationsCenter({
  className,
  side = 'bottom',
}: {
  className?: string
  side?: 'bottom' | 'right'
}) {
  const authStatus = useAuth((s) => s.status)
  const items = useNotifications((s) => s.items)
  const unread = useNotifications((s) => s.unreadCount)
  const failed = useNotifications((s) => s.failed)
  const refresh = useNotifications((s) => s.refresh)
  const markRead = useNotifications((s) => s.markRead)
  const [open, setOpen] = useState(false)

  if (authStatus !== 'authenticated') return null

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) void refresh()
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            'relative h-9 w-9 rounded-full text-foreground/80 hover:bg-secondary hover:text-foreground',
            className,
          )}
          aria-label={
            unread > 0 ? `Notifications, ${unread} non lue${unread > 1 ? 's' : ''}` : 'Notifications'
          }
          title="Notifications"
        >
          <BellNotificationsIcon size={19} aria-hidden="true" />
          {unread > 0 && (
            <motion.span
              key={unread}
              initial={{ scale: 0.5 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 500, damping: 18 }}
              className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 font-mono text-[10px] font-semibold text-accent-foreground tabular-nums"
            >
              {unread > 99 ? '99+' : unread}
            </motion.span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        side={side}
        align="end"
        sideOffset={8}
        collisionPadding={12}
        className="w-[min(92vw,400px)] rounded-xl p-0"
      >
        <div className="flex h-12 items-center justify-between border-b border-border pl-4 pr-2">
          <h2 className="text-sm font-semibold">Notifications</h2>
          {unread > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={() => void markRead()}
            >
              <CheckDoubleIcon size={14} aria-hidden="true" />
              Tout marquer comme lu
            </Button>
          )}
        </div>

        <div className="max-h-[min(60vh,440px)] overflow-y-auto" aria-live="polite">
          {failed && (
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
              <p className="text-xs text-destructive">Les notifications n&apos;ont pas pu être chargées.</p>
              <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => void refresh()}>
                Réessayer
              </Button>
            </div>
          )}
          {items.length === 0 ? (
            !failed && (
              <div className="px-4 py-8">
                <p className="text-sm font-medium">Aucune notification</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Vos messages, vos commandes et vos paiements apparaîtront ici.
                </p>
              </div>
            )
          ) : (
            <ul className="divide-y divide-border">
              {items.map((n) => (
                <NotificationRow
                  key={n.id}
                  notification={n}
                  onOpen={() => {
                    void markRead(n.id)
                    setOpen(false)
                  }}
                />
              ))}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

function NotificationRow({
  notification: n,
  onOpen,
}: {
  notification: AppNotification
  onOpen: () => void
}) {
  return (
    <li>
      <Link
        href={n.href}
        prefetch={false}
        onClick={onOpen}
        className={cn(
          'flex gap-3 px-4 py-3 transition-colors hover:bg-secondary/60',
          !n.read && 'bg-accent/5',
        )}
      >
        <NotificationIcon
          event={n.event}
          className={cn('mt-0.5 shrink-0', n.read ? 'text-muted-foreground' : 'text-accent')}
        />
        <div className="min-w-0 flex-1">
          <p className={cn('text-sm', n.read ? 'font-medium text-muted-foreground' : 'font-semibold')}>
            {n.title}
            {!n.read && <span className="sr-only"> (non lue)</span>}
          </p>
          <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{n.body}</p>
          <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
            {formatDateFr(n.created_at, true)}
          </p>
        </div>
      </Link>
    </li>
  )
}
