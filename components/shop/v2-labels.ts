import type {
  CurrencyCode,
  EscrowStatus,
  FulfillmentMode,
  ListingCondition,
  ListingStatus,
  ListingType,
  OrderStatus,
  SuborderStatus,
} from '@/lib/v2/types'
import { formatMinor } from '@/lib/v2/money'

export const CONDITION_LABELS: Record<string, string> = {
  new: 'Neuf',
  like_new: 'Comme neuf',
  used: 'Occasion',
  for_parts: 'Pour pièces',
}

export const LISTING_TYPE_LABELS: Record<string, string> = {
  c2c: 'Particulier',
  b2c: 'Boutique',
}

export const LISTING_STATUS_LABELS: Record<string, string> = {
  draft: 'Brouillon',
  active: 'Disponible',
  paused: 'En pause',
  reserved: 'Réservé',
  sold: 'Vendu',
  removed: 'Retiré',
}

export const FULFILLMENT_LABELS: Record<string, string> = {
  pickup: 'Retrait sur place',
  delivery: 'Livraison',
  local_delivery: 'Livraison locale',
  shipping: 'Expédition',
}

export const SELLER_LEVEL_LABELS = ['Particulier', 'Vendeur vérifié', 'Entreprise vérifiée'] as const

export const ORDER_STATUS_META: Record<
  string,
  { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  pending_payment: { label: 'En attente de paiement', tone: 'warning' },
  confirmed: { label: 'Confirmée', tone: 'info' },
  paid: { label: 'Payée', tone: 'info' },
  partially_fulfilled: { label: 'Partiellement livrée', tone: 'info' },
  fulfilled: { label: 'Expédiée / Livrée', tone: 'info' },
  completed: { label: 'Terminée', tone: 'success' },
  cancelled: { label: 'Annulée', tone: 'danger' },
  refunded: { label: 'Remboursée', tone: 'danger' },
}

export const SUBORDER_STATUS_META: Record<
  string,
  { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  pending_payment: { label: 'En attente de paiement', tone: 'warning' },
  confirmed: { label: 'Confirmée', tone: 'info' },
  paid: { label: 'Payée', tone: 'info' },
  preparing: { label: 'En préparation', tone: 'info' },
  ready_for_pickup: { label: 'Prête au retrait', tone: 'info' },
  shipped: { label: 'Expédiée', tone: 'info' },
  delivered: { label: 'Livrée', tone: 'success' },
  completed: { label: 'Terminée', tone: 'success' },
  cancelled: { label: 'Annulée', tone: 'danger' },
  disputed: { label: 'En litige', tone: 'danger' },
  refunded: { label: 'Remboursée', tone: 'danger' },
}

/** A courier has nothing left to do for these. */
export const DELIVERY_OVER_STATUSES = new Set(['completed', 'cancelled', 'refunded'])

export const ESCROW_STATUS_META: Record<
  string,
  { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  held: { label: 'Argent bloqué', tone: 'warning' },
  releasable: { label: 'Vendeur payé', tone: 'success' },
  paid_out: { label: 'Vendeur payé', tone: 'success' },
  frozen_dispute: { label: 'Litige ouvert', tone: 'danger' },
  refunded: { label: 'Remboursé', tone: 'danger' },
}

export const PAYMENT_PROVIDER_LABELS: Record<string, string> = {
  kadryza: 'Airtel Money ou Moov Money',
  manual: 'Virement ou Mobile Money',
  cod: 'Espèces à la remise',
  mobile_money: 'Mobile Money',
  paystack: 'Paiement en ligne',
  sandbox: 'Paiement de test',
}

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  initiated: 'en attente',
  pending_provider: 'en attente',
  settled: 'reçu',
  failed: 'échoué',
  expired: 'annulé',
  refunded: 'remboursé',
}

/** How a seller can receive a payout. An administrator sends the money, so the name must say which account. */
export const PAYOUT_METHOD_LABELS: Record<string, string> = {
  airtel_money: 'Airtel Money',
  moov_money: 'Moov Money',
  bank_transfer: 'Virement bancaire',
  sepa: 'Virement SEPA',
  interac: 'Virement Interac',
  mobile_money: 'Mobile Money',
}

export const LEDGER_LABELS: Record<string, string> = {
  escrow_capture: "Paiement bloqué jusqu'à la remise",
  escrow_release: 'Vente versée',
  escrow_refund: "Remboursement de l'acheteur",
  cod_commission: 'Commission sur vente en espèces',
  payout_request: 'Demande de retrait',
  payout_settlement: 'Retrait versé',
  payout_reversal: 'Retrait annulé',
  return_reserve: 'Mis de côté pour un retour',
  return_release: 'Retour annulé',
  cod_commission_return: 'Commission rendue après un retour',
}

/** Why a buyer sends an item back. */
export const RETURN_REASONS = [
  { value: 'damaged', label: 'Abîmé ou en panne' },
  { value: 'not_as_described', label: "Différent de l'annonce" },
  { value: 'wrong_item', label: 'Mauvais article reçu' },
  { value: 'changed_mind', label: "J'ai changé d'avis" },
] as const

export const RETURN_REASON_LABELS: Record<string, string> = Object.fromEntries(
  RETURN_REASONS.map((r) => [r.value, r.label]),
)

/** What a buyer can choose when reporting a listing. */
export const REPORT_REASONS = [
  { value: 'fraud', label: 'Fraude ou arnaque suspectée' },
  { value: 'counterfeit', label: 'Produit contrefait ou non conforme' },
  { value: 'prohibited', label: 'Article interdit' },
  { value: 'spam', label: 'Spam ou doublon' },
  { value: 'other', label: 'Autre motif' },
] as const

export const REPORT_REASON_LABELS: Record<string, string> = {
  ...Object.fromEntries(REPORT_REASONS.map((r) => [r.value, r.label])),
  abuse: 'Comportement abusif',
}

export const CANCEL_REASON_LABELS: Record<string, string> = {
  payment_expired: "Le paiement n'est pas arrivé à temps. Les articles ont été remis en vente.",
  payment_failed: 'Le paiement a échoué.',
  buyer: 'Vous avez annulé cette commande.',
  seller: 'Le vendeur a annulé cette commande.',
  admin: "L'équipe Dounia Market a annulé cette commande.",
}

export const COUNTRY_OPTIONS = [
  { code: 'TD', label: 'Tchad' },
  { code: 'FR', label: 'France' },
  { code: 'BE', label: 'Belgique' },
  { code: 'CH', label: 'Suisse' },
  { code: 'CA', label: 'Canada' },
  { code: 'US', label: 'États-Unis' },
  { code: 'CM', label: 'Cameroun' },
  { code: 'SN', label: 'Sénégal' },
  { code: 'CI', label: "Côte d'Ivoire" },
  { code: 'GA', label: 'Gabon' },
] as const

export function getConditionLabel(condition: ListingCondition | string): string {
  return CONDITION_LABELS[condition] ?? condition
}

export function getListingTypeLabel(listingType: ListingType | string): string {
  return LISTING_TYPE_LABELS[listingType] ?? listingType
}

export function getListingStatusLabel(status: ListingStatus | string): string {
  return LISTING_STATUS_LABELS[status] ?? status
}

export function getFulfillmentLabel(mode: FulfillmentMode | string): string {
  return FULFILLMENT_LABELS[mode] ?? mode
}

export function formatDeliveryFee(feeMinor: number, currency: CurrencyCode): string {
  return feeMinor > 0 ? formatMinor(feeMinor, currency) : 'Gratuit'
}

export function getSellerLevelLabel(tier?: number): string {
  return SELLER_LEVEL_LABELS[tier ?? 0] ?? SELLER_LEVEL_LABELS[0]
}

export function getOrderStatusMeta(status: OrderStatus | string) {
  return ORDER_STATUS_META[status] ?? { label: status, tone: 'neutral' as const }
}

export function getSuborderStatusMeta(status: SuborderStatus | string) {
  return SUBORDER_STATUS_META[status] ?? { label: status, tone: 'neutral' as const }
}

export function getEscrowStatusMeta(status: EscrowStatus | string) {
  return ESCROW_STATUS_META[status] ?? { label: status, tone: 'neutral' as const }
}

export function toneClasses(tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger'): string {
  switch (tone) {
    case 'success':
      return 'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
    case 'info':
      return 'border-primary/20 bg-primary/10 text-primary'
    case 'warning':
      return 'border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-400'
    case 'danger':
      return 'border-destructive/20 bg-destructive/10 text-destructive'
    default:
      return 'border-border bg-secondary text-secondary-foreground'
  }
}

export function formatDateFr(value?: string | null, withTime = false): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date)
}

export function formatTimeFr(value?: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

const HERE = 'https://here.invalid'

/** Where to go next, only inside this site. The URL parser decides: it drops tabs and reads "\\" as "/". */
export function safeInternalPath(raw?: string | null, fallback = '/compte'): string {
  const path = raw?.trim()
  if (!path?.startsWith('/') || !URL.canParse(path, HERE)) return fallback
  const url = new URL(path, HERE)
  return url.origin === HERE && !url.pathname.startsWith('//') ? path : fallback
}

export function formatDeliveryAddressSummary(raw: unknown): {
  recipient?: string
  phone?: string
  lines: string[]
  notes?: string
} {
  if (!raw || typeof raw !== 'object') {
    return { lines: [] }
  }
  const obj = raw as Record<string, unknown>
  const recipient = typeof obj.recipient_name === 'string' ? obj.recipient_name : undefined
  const phone = typeof obj.phone === 'string' ? obj.phone : undefined
  const notes = typeof obj.notes === 'string' ? obj.notes : undefined
  const addressLine = typeof obj.address_line === 'string' ? obj.address_line : undefined
  const district = typeof obj.district === 'string' ? obj.district : undefined
  const city = typeof obj.city === 'string' ? obj.city : undefined
  const countryCode = typeof obj.country_code === 'string' ? obj.country_code : undefined
  const loc = [district, city, countryCode].filter(Boolean).join(', ')
  const lines = [addressLine, loc].filter((s): s is string => Boolean(s && s.trim()))
  return { recipient, phone, lines, notes }
}
