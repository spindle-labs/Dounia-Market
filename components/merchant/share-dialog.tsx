'use client'

import Image from 'next/image'
import { Package } from '@/components/icons'
import { ShareButtons } from '@/components/shop/share-buttons'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatMinor } from '@/lib/v2/money'
import { smallPhoto } from '@/lib/v2/photos'
import type { ListingSummary } from '@/lib/v2/types'

export function ShareDialog({
  listing,
  justPublished,
  onClose,
}: {
  listing: ListingSummary | null
  justPublished: boolean
  onClose: () => void
}) {
  const photo = smallPhoto(listing?.primary_media)
  return (
    <Dialog open={Boolean(listing)} onOpenChange={(open) => !open && onClose()}>
      {listing && (
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">
              {justPublished ? 'Votre annonce est en ligne' : 'Partager cette annonce'}
            </DialogTitle>
            <DialogDescription>
              Envoyez-la à vos contacts et dans vos groupes. Le lien montre la photo et le prix.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-3.5 border-y border-border py-3.5">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-secondary">
              {photo ? (
                <Image src={photo} alt="" fill sizes="64px" className="object-cover" />
              ) : (
                <Package className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <p className="line-clamp-2 text-sm font-medium text-foreground">{listing.title}</p>
              <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-foreground">
                {formatMinor(listing.price_minor, listing.currency)}
              </p>
            </div>
          </div>
          <ShareButtons listing={listing} />
        </DialogContent>
      )}
    </Dialog>
  )
}
