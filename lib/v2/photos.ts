import type { ListingMedia } from './types'

/** The lightest file that shows a photo in a list. */
export function smallPhoto(media?: ListingMedia | null): string | undefined {
  return media?.thumbnail_url ?? media?.public_url
}

export function mainPhoto(media?: ListingMedia[] | null): ListingMedia | undefined {
  return media?.find((m) => m.is_primary) ?? media?.[0]
}
