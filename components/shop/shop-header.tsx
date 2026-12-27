'use client'

import { useState } from 'react'
import { MapPin, ShieldCheck, Star } from '@/components/icons'
import { formatRatingFromBp } from '@/lib/v2/money'
import type { PublicSellerProfile } from '@/lib/v2/types'
import { FollowButton } from './follow-button'
import { getSellerLevelLabel } from './v2-labels'

export function ShopHeader({ seller, name, listingCount }: { seller: PublicSellerProfile; name: string; listingCount: number }) {
  const [followers, setFollowers] = useState(seller.follower_count)
  const verified = seller.verification_status === 'verified'
  const since = new Date(seller.created_at).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })

  return (
    <header className="border-b border-foreground/8 pb-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">{name}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
            {name !== seller.display_name && <span>Tenue par {seller.display_name}</span>}
            {verified && (
              <span className="inline-flex items-center gap-1.5 font-medium text-accent">
                <ShieldCheck size={15} aria-hidden="true" />
                {getSellerLevelLabel(seller.tier)}
              </span>
            )}
            {seller.city && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={15} accent="var(--accent)" aria-hidden="true" />
                {seller.city}
              </span>
            )}
            {seller.rating_count > 0 && (
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Star size={14} color="var(--accent)" fill="var(--accent)" aria-hidden="true" />
                {formatRatingFromBp(seller.rating_avg_bp)} ({seller.rating_count} avis)
              </span>
            )}
            <span>Vend ici depuis {since}</span>
          </p>
        </div>
        <FollowButton
          seller={{ seller_id: seller.user_id, name, city: seller.city, verified, active_listings: listingCount }}
          onChange={(following) => setFollowers((n) => Math.max(0, n + (following ? 1 : -1)))}
          className="bg-secondary shadow-none hover:bg-secondary/70"
        />
      </div>
      {seller.bio && <p className="mt-4 max-w-[65ch] text-sm leading-relaxed text-foreground/85">{seller.bio}</p>}
      <p className="mt-4 text-sm text-muted-foreground tabular-nums">
        {listingCount} annonce{listingCount > 1 ? 's' : ''}
        {followers > 0 && `, ${followers} abonné${followers > 1 ? 's' : ''}`}
      </p>
    </header>
  )
}
