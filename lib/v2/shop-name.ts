import type { PublicSellerProfile } from './types'

/** The name on the sign: the company's, else the shop's, else the person's. The server uses the same order. */
export function shopName(seller: PublicSellerProfile): string {
  return seller.business_name || seller.stores?.find((s) => s.status === 'active')?.name || seller.display_name
}
