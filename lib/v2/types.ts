// Canonical TypeScript contract generated from Dounia-backend docs/openapi/v2.json (OpenAPI 3.1.0).
// Do not store raw session tokens in client state or localStorage.

export type CurrencyCode = 'XAF' | 'XOF' | 'EUR' | 'USD' | 'CAD'

export type UserRole = 'buyer' | 'seller' | 'admin' | 'super_admin' | (string & {})

export type UserStatus = 'active' | 'suspended' | 'banned' | 'deleted' | (string & {})

export type SellerVerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected' | 'suspended'

export type StoreType = 'personal' | 'business' | (string & {})

export type StoreStatus = 'active' | 'paused' | (string & {})

export type ListingCondition = 'new' | 'like_new' | 'used' | 'for_parts' | (string & {})

export type ListingType = 'c2c' | 'b2c' | (string & {})

export type ListingStatus = 'draft' | 'active' | 'paused' | 'reserved' | 'sold' | 'removed' | (string & {})

export type ModerationStatus = 'approved' | 'pending' | 'rejected' | (string & {})

export type FulfillmentMode = 'pickup' | 'local_delivery' | 'shipping' | (string & {})

export type ListingSort = 'relevance' | 'newest' | 'price_asc' | 'price_desc'

export type OtpChannel = 'email' | 'phone'

export type OtpPurpose = 'login' | 'register' | 'verify_email' | 'verify_phone'

export type SellerSuborderNextStatus = 'preparing' | 'ready_for_pickup' | 'shipped'

export type ReportTargetType = 'listing' | 'user' | 'message' | 'question'

export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed' | (string & {})

export type DisputeDecision = 'release_to_seller' | 'refund_buyer'

export type ReviewRole = 'buyer_to_seller' | 'seller_to_buyer' | (string & {})

export type MessageKind = 'text' | 'image' | 'offer' | 'system' | (string & {})

export type OfferStatus = 'pending' | 'accepted' | 'declined' | 'countered' | 'expired' | 'consumed' | (string & {})

export type OrderStatus =
  | 'pending_payment'
  | 'confirmed'
  | 'paid'
  | 'partially_fulfilled'
  | 'fulfilled'
  | 'completed'
  | 'cancelled'
  | 'refunded'
  | (string & {})

export type SuborderStatus =
  | 'pending_payment'
  | 'confirmed'
  | 'paid'
  | 'preparing'
  | 'ready_for_pickup'
  | 'shipped'
  | 'delivered'
  | 'completed'
  | 'cancelled'
  | 'disputed'
  | 'refunded'
  | (string & {})

export type EscrowStatus =
  | 'held'
  | 'releasable'
  | 'paid_out'
  | 'frozen_dispute'
  | 'refunded'
  | (string & {})

export type PayoutStatus = 'pending' | 'processing' | 'paid' | 'failed' | 'cancelled' | (string & {})

export type WalletEntryDirection = 'CREDIT' | 'DEBIT'

// ---------------------------------------------------------------------------
// RFC 9457 Problem Details
// ---------------------------------------------------------------------------

export interface ProblemDetailItem {
  location?: string
  message?: string
  value?: unknown
}

export interface ProblemDetails {
  type?: string
  title?: string
  status?: number
  detail?: string
  instance?: string
  errors?: ProblemDetailItem[] | null
}

// ---------------------------------------------------------------------------
// Auth, User & Session
// ---------------------------------------------------------------------------

export interface User {
  id: string
  display_name: string
  email?: string
  email_verified_at?: string
  phone?: string
  phone_verified_at?: string
  avatar_url?: string
  roles: UserRole[] | null
  status: UserStatus
  created_at: string
  updated_at: string
}

export interface UserSummary {
  id: string
  display_name: string
  email?: string
  phone?: string
  roles: UserRole[] | null
  status: UserStatus
  created_at: string
  updated_at: string
}

export interface Session {
  id: string
  user_id: string
  device_label?: string
  ip_address?: string
  user_agent?: string
  is_current?: boolean
  expires_at: string
  last_used_at: string
  revoked_at?: string
  created_at: string
}

/** Raw upstream Go v2 auth payload (only handled server-side inside BFF routes). */
export interface AuthResult {
  token: string
  expires_at: string
  session: Session
  user: User
}

/** Sanitized auth payload returned to the browser by Next.js BFF routes (never includes token). */
export interface SanitizedAuthResult {
  expires_at: string
  session: Session
  user: User
}

export interface RegisterRequestBody {
  display_name: string
  email?: string
  phone?: string
  password: string
  device_label?: string
  /** What a registration code gave: the contact is then verified from the start. */
  proof?: string
  accept_terms?: boolean
}

export interface RegistrationProof {
  proof?: string
  expires_at?: string
  /** The contact already has an account: the person is signed in. */
  session?: SanitizedAuthResult
}

export interface LoginRequestBody {
  email?: string
  phone?: string
  password: string
  device_label?: string
}

export interface OtpSendRequestBody {
  channel: OtpChannel
  destination: string
  purpose: OtpPurpose
}

export interface LoginMethods {
  password: boolean
  code_channels: OtpChannel[]
}

export interface OTPSendResult {
  challenge_id: string
  sent: boolean
  channel: string
  destination_masked: string
  purpose: string
  expires_at: string
}

export interface OtpVerifyRequestBody {
  channel: OtpChannel
  destination: string
  purpose: OtpPurpose
  challenge_id: string
  code: string
  device_label?: string
  display_name?: string
}

export interface LogoutOutputBody {
  revoked: boolean
}

export interface LogoutAllOutputBody {
  revoked_count: number
}

export interface SessionsListOutputBody {
  sessions: Session[] | null
}

export interface RevokeSessionOutputBody {
  revoked: boolean
  session_id: string
}

export interface UpdateMeRequestBody {
  display_name?: string
  avatar_url?: string
}

// ---------------------------------------------------------------------------
// Sellers & Stores
// ---------------------------------------------------------------------------

export interface Store {
  id: string
  owner_id: string
  slug: string
  name: string
  description?: string
  city?: string
  country_code: string
  store_type: StoreType
  status: StoreStatus
  created_at: string
  updated_at: string
}

export interface StoreSummary {
  id: string
  slug: string
  name: string
  store_type: StoreType
  city?: string
  country_code: string
}

export interface PublicStoreView {
  store: Store
  seller_display_name: string
  seller_tier: number
  seller_verification_status: SellerVerificationStatus
  seller_rating_avg_bp: number
  seller_rating_count: number
}

export interface ListStoresOutputBody {
  stores: Store[] | null
}

export interface CreateStoreRequestBody {
  name: string
  slug?: string
  description?: string
  city?: string
  country_code?: string
  store_type?: 'personal' | 'business'
}

export interface UpdateStoreRequestBody {
  name?: string
  description?: string
  city?: string
  country_code?: string
  status?: 'active' | 'paused'
}

export interface SellerProfile {
  user_id: string
  tier: number
  verification_status: SellerVerificationStatus
  business_name?: string
  bio?: string
  city?: string
  country_code: string
  tax_id_masked?: string
  rating_avg_bp: number
  rating_count: number
  response_time_sec?: number
  created_at: string
  updated_at: string
}

export interface SellerSummary {
  user_id: string
  display_name: string
  avatar_url?: string
  city?: string
  country_code: string
  tier: number
  verification_status: SellerVerificationStatus
  rating_avg_bp: number
  rating_count: number
  response_time_sec?: number
}

export interface PublicSellerProfile {
  user_id: string
  display_name: string
  avatar_url?: string
  bio?: string
  business_name?: string
  city?: string
  country_code: string
  tier: number
  verification_status: SellerVerificationStatus
  rating_avg_bp: number
  rating_count: number
  response_time_sec?: number
  follower_count: number
  stores: Store[] | null
  created_at: string
}

export interface SellerMeResponse {
  profile: SellerProfile
  roles: UserRole[] | null
  stores: Store[] | null
}

export interface ActivateRequestBody {
  store_name?: string
  bio?: string
  city?: string
  country_code?: string
}

export interface ActivateResponse {
  profile: SellerProfile
  roles: UserRole[] | null
  personal_store: Store
  stores: Store[] | null
}

export interface UpdateSellerMeRequestBody {
  business_name?: string
  bio?: string
  city?: string
  country_code?: string
}

export type SellerFileKind = 'individual' | 'verified' | 'business'

export type SellerFileStatus =
  | 'draft'
  | 'submitted'
  | 'in_review'
  | 'changes_requested'
  | 'approved'
  | 'rejected'
  | 'withdrawn'
  | 'revoked'

export type SellerPaperKind = 'id_front' | 'id_back' | 'selfie' | 'trade_register' | 'tax_certificate'

export type PaperReason = 'unreadable' | 'expired' | 'mismatch' | 'incomplete' | 'wrong_paper' | 'other'

export interface SellerAnswers {
  person: {
    first_name: string
    last_name: string
    birth_date: string
    phone: string
    city: string
    district: string
  }
  identity: { type: string; number: string; expires_on: string }
  business: {
    legal_name: string
    legal_form: string
    trade_register: string
    tax_number: string
    role: string
    address: string
  }
  shop: { name: string; description: string; categories: string[] }
  payout: { provider: string; phone: string; holder: string }
}

export interface SellerPaper {
  id: string
  kind: SellerPaperKind
  mime_type: string
  size_bytes: number
  status: 'received' | 'accepted' | 'refused'
  reason: PaperReason | ''
  /** False once the photo itself was deleted. */
  kept: boolean
  created_at: string
}

export interface SellerFile {
  id: string
  reference: string
  kind: SellerFileKind
  status: SellerFileStatus
  answers: SellerAnswers
  papers: SellerPaper[]
  needed_papers: SellerPaperKind[]
  /** What is still needed before it can be sent: "section.field" or "paper.kind". */
  missing: string[]
  /** What the reviewer asked to correct, written the same way. */
  to_fix: string[]
  note: string
  events: { status: SellerFileStatus; note: string; created_at: string }[]
  submitted_at?: string
  decided_at?: string
  created_at: string
  updated_at: string
}

export interface SellerDesk {
  /** False when the server cannot keep papers safely: no file can be opened. */
  available: boolean
  /** An address or a number was proved with a code: needed before a verified or business file. */
  contact_proved: boolean
  selling: boolean
  tier: number
  verification_status: SellerVerificationStatus
  rules_version: string
  file?: SellerFile
}

export type SellerFileQueue = 'waiting' | 'changes_requested' | 'approved' | 'rejected' | 'revoked'

export interface SellerFileSummary {
  id: string
  reference: string
  kind: SellerFileKind
  status: SellerFileStatus
  name: string
  city: string
  /** False when the server cannot decrypt it: name and city are then empty. */
  readable: boolean
  reviewer: string
  submitted_at?: string
  decided_at?: string
}

export interface SellerFileReview {
  file: SellerFile
  account: {
    id: string
    name: string
    email: string
    phone: string
    email_verified: boolean
    phone_verified: boolean
    tier: number
    listings: number
    sales: number
    reports: number
    created_at: string
  }
  reviewer: string
  /** The administrator reading it took this file and may decide. */
  taken: boolean
  /** The administrator reading it opened this file: somebody else must decide. */
  mine: boolean
  twins: {
    what: 'identity' | 'trade_register' | 'tax_number' | 'payout'
    user_id: string
    name: string
    account_status: string
    file_id: string
    reference: string
    status: SellerFileStatus
  }[]
  past: { reference: string; kind: SellerFileKind; status: SellerFileStatus; note: string; decided_at?: string }[]
}

export interface SellerFileDecision {
  outcome: 'approve' | 'request_changes' | 'reject'
  papers?: { kind: SellerPaperKind; reason: PaperReason }[]
  fields?: string[]
  note?: string
}

// ---------------------------------------------------------------------------
// Catalog: Categories, Listings & Media
// ---------------------------------------------------------------------------

export interface Category {
  id: string
  slug: string
  name: string
  parent_id?: string
  sort_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface CategorySummary {
  id: string
  slug: string
  name: string
}

export interface ListCategoriesOutputBody {
  items: Category[] | null
}

export interface CreateCategoryInputBody {
  name: string
  slug?: string
  parent_id?: string
  sort_order?: number
  is_active?: boolean
}

export interface UpdateCategoryInputBody {
  name?: string
  slug?: string
  parent_id?: string
  clear_parent?: boolean
  sort_order?: number
  is_active?: boolean
}

export interface ListingMedia {
  id: string
  listing_id: string
  storage_key: string
  public_url: string
  /** A light copy for lists. Missing when the photo is already light. */
  thumbnail_url?: string
  mime_type: string
  size_bytes: number
  sort_order: number
  is_primary: boolean
  created_at: string
}

export interface Listing {
  id: string
  store_id: string
  seller_id: string
  category_id: string
  slug: string
  title: string
  description: string
  condition: ListingCondition
  listing_type: ListingType
  /** What one item costs now. During a promotion this is the reduced price. */
  price_minor: number
  /** Only during a promotion: the price it comes back to, and when. */
  regular_price_minor?: number
  promo_ends_at?: string
  currency: CurrencyCode
  stock_qty: number
  is_negotiable: boolean
  fulfillment_modes: FulfillmentMode[] | null
  local_delivery_fee_minor: number
  shipping_fee_minor: number
  city: string
  district?: string
  lat?: number
  lng?: number
  status: ListingStatus
  moderation_status: ModerationStatus
  sold_at?: string
  expires_at?: string
  created_at: string
  updated_at: string
}

export interface ListingSummary extends Listing {
  category: CategorySummary
  store: StoreSummary
  seller: SellerSummary
  media_count: number
  primary_media?: ListingMedia
  /** The buyer has to choose an option. */
  has_variants: boolean
  has_quantity_prices: boolean
  score?: number
}

/** An option of a listing, such as a size or a colour. */
export interface ListingVariant {
  id: string
  label: string
  stock_qty: number
}

/** Without an id, the option is new. */
export interface ListingVariantInput {
  id?: string
  label: string
  /** Required for a new option. Left out, the stock of an existing one does not change. */
  stock_qty?: number
}

/** From this many items, all options together, each one costs this much. */
export interface QuantityPrice {
  min_qty: number
  price_minor: number
}

/** A question about a listing. Everybody reads it once the seller has answered. */
export interface ListingQuestion {
  id: string
  question: string
  answer?: string
  answered_at?: string
  created_at: string
  mine: boolean
}

export interface ReceivedQuestion extends ListingQuestion {
  listing_id: string
  listing_title: string
  listing_slug: string
  photo_url?: string
}

export interface FollowedSeller {
  seller_id: string
  name: string
  city?: string
  verified: boolean
  active_listings: number
  followed_at: string
}

export interface ListingDetail extends Listing {
  category: CategorySummary
  store: StoreSummary
  seller: SellerSummary
  media: ListingMedia[] | null
  /** Empty when the listing is sold as is. Otherwise stock_qty is their total. */
  variants: ListingVariant[] | null
  quantity_prices: QuantityPrice[] | null
}

export interface ListingPage {
  items: ListingSummary[] | null
  total: number
  limit: number
  offset: number
}

export interface Suggestions {
  /** What the choice comes from. "off" when the user turned suggestions off. */
  basis: 'activity' | 'popular' | 'off'
  items: ListingSummary[] | null
}

export interface ListingSearchParams {
  q?: string
  category_id?: string
  seller_id?: string
  city?: string
  condition?: ListingCondition
  listing_type?: ListingType
  currency?: CurrencyCode
  min_price_minor?: number | string
  max_price_minor?: number | string
  status?: 'active' | 'sold' | 'reserved'
  sort?: ListingSort
  limit?: number
  offset?: number
}

export interface CreateListingInputBody {
  store_id?: string
  category_id: string
  title: string
  description?: string
  condition: ListingCondition
  listing_type?: ListingType
  price_minor: number
  currency: CurrencyCode
  stock_qty?: number
  variants?: ListingVariantInput[]
  /** An empty list removes them. */
  quantity_prices?: QuantityPrice[]
  is_negotiable?: boolean
  fulfillment_modes?: FulfillmentMode[]
  local_delivery_fee_minor?: number
  shipping_fee_minor?: number
  city: string
  district?: string
  lat?: number
  lng?: number
  status?: 'draft' | 'active'
}

export interface UpdateListingInputBody {
  category_id?: string
  title?: string
  description?: string
  condition?: ListingCondition
  listing_type?: ListingType
  price_minor?: number
  currency?: CurrencyCode
  stock_qty?: number
  variants?: ListingVariantInput[]
  /** An empty list removes them. */
  quantity_prices?: QuantityPrice[]
  is_negotiable?: boolean
  fulfillment_modes?: FulfillmentMode[]
  local_delivery_fee_minor?: number
  shipping_fee_minor?: number
  city?: string
  district?: string
  clear_district?: boolean
  lat?: number
  lng?: number
  clear_coords?: boolean
}

export interface RelistListingInputBody {
  stock_qty?: number
}

export interface ListingModerationResult {
  listing_id: string
  status: ListingStatus
  moderation_status: ModerationStatus
  updated_at: string
}

// ---------------------------------------------------------------------------
// Cart & Addresses
// ---------------------------------------------------------------------------

export interface CartItemView {
  listing_id: string
  variant_id?: string
  variant_label?: string
  seller_id: string
  seller_name: string
  store_id: string
  title: string
  slug: string
  photo_url?: string
  currency: CurrencyCode
  list_price_minor: number
  unit_price_minor: number
  qty: number
  line_total_minor: number
  stock_qty: number
  listing_status: ListingStatus
  offer_applied: boolean
  offer_id?: string
  quantity_price_applied: boolean
}

export interface CartView {
  id: string
  currency?: CurrencyCode
  subtotal_minor: number
  items: CartItemView[] | null
}

export interface AddCartItemInputBody {
  listing_id: string
  variant_id?: string
  qty: number
}

export interface UpdateCartItemInputBody {
  qty: number
}

export interface DeliveryAddress {
  id: string
  user_id: string
  label: string
  recipient_name: string
  phone: string
  country_code: string
  city: string
  district?: string
  address_line: string
  notes?: string
  is_default: boolean
  created_at: string
  updated_at: string
}

export interface AddressesOutputBody {
  addresses: DeliveryAddress[] | null
}

export interface CreateAddressInputBody {
  label: string
  recipient_name: string
  phone: string
  country_code?: string
  city: string
  district?: string
  address_line: string
  notes?: string
  is_default?: boolean
}

export interface PatchAddressInputBody {
  label?: string
  recipient_name?: string
  phone?: string
  country_code?: string
  city?: string
  district?: string
  address_line?: string
  notes?: string
  is_default?: boolean
}

// ---------------------------------------------------------------------------
// Checkout, Orders & Suborders
// ---------------------------------------------------------------------------

export interface PreviewItem {
  listing_id: string
  title: string
  unit_price_minor: number
  qty: number
  line_total_minor: number
  offer_applied: boolean
  offer_id?: string
}

export interface PreviewSuborder {
  seller_id: string
  store_id: string
  currency: CurrencyCode
  subtotal_minor: number
  shipping_minor: number
  commission_minor: number
  seller_net_minor: number
  items: PreviewItem[] | null
}

/** What a store charges to send a parcel to a city, in XAF. */
export interface DeliveryRate {
  city: string
  fee_minor: number
}

export interface FulfillmentOption {
  mode: FulfillmentMode
  available: boolean
  /** other_city: a seller does not deliver by hand in the city of the address. */
  unavailable?: 'not_offered' | 'other_city'
  shipping_minor: number
}

export interface CheckoutPreview {
  currency: CurrencyCode
  subtotal_minor: number
  shipping_minor: number
  total_minor: number
  suborders: PreviewSuborder[] | null
  fulfillment_options: FulfillmentOption[] | null
}

/** One article bought at once: the cart is neither read nor emptied. */
export interface DirectItem {
  listing_id: string
  variant_id?: string
  qty: number
}

export interface CreateOrderInputBody {
  item?: DirectItem
  delivery_address_id?: string
  delivery_address?: Record<string, unknown>
  fulfillment_mode?: FulfillmentMode
  provider?: string
  customer_email?: string
  customer_phone?: string
  expected_total_minor?: number
}

export interface HandoffPINInfo {
  suborder_id: string
  pin: string
}

export interface PaymentIntentSummary {
  id: string
  provider: string
  provider_ref?: string
  currency: CurrencyCode
  amount_minor: number
  status: string
  settled_at?: string
  checkout_url?: string
  received_at?: string
  pay_to?: ManualAccount[] | null
  buyer_reference?: string
}

export interface ManualAccount {
  name: string
  number: string
  holder: string
}

export interface OrderItem {
  id: string
  suborder_id: string
  listing_id: string
  offer_id?: string
  title_snapshot: string
  unit_price_minor: number
  qty: number
  line_total_minor: number
  created_at: string
}

export interface Suborder {
  id: string
  order_id: string
  seller_id: string
  store_id: string
  currency: CurrencyCode
  subtotal_minor: number
  shipping_minor: number
  commission_minor: number
  seller_net_minor: number
  status: SuborderStatus
  tracking_code?: string
  cancel_note?: string
  shipped_at?: string
  delivered_at?: string
  completed_at?: string
  items: OrderItem[] | null
  courier?: Courier
  return?: OrderReturn
  /** Until when the buyer can ask for a return. Absent when they cannot. */
  returnable_until?: string
  created_at: string
  updated_at: string
}

/** Who brings a parcel, once somebody has opened the seller's link. */
export interface Courier {
  name: string
  phone?: string
  claimed_at: string
}

export interface DeliveryLink {
  /** Secret part of the link: whoever has it can take the delivery. */
  code: string
  expires_at: string
  courier?: Courier
}

/** A parcel as its courier sees it. */
export interface Delivery {
  id: string
  order_reference: string
  status: SuborderStatus
  store_name: string
  seller_phone?: string
  city: string
  /** Absent once the sale is over. */
  address?: unknown
  items: string[]
  currency: CurrencyCode
  /** Cash to collect from the buyer. 0 when the order is already paid. */
  collect_minor: number
  claimed_at: string
  completed_at?: string
}

export type ReturnReason = 'damaged' | 'not_as_described' | 'wrong_item' | 'changed_mind'

/** A buyer's request to send items of a completed sale back. */
export interface OrderReturn {
  id: string
  suborder_id: string
  reason: ReturnReason
  details: string
  status: 'requested' | 'accepted' | 'refused' | 'cancelled' | 'refunded'
  amount_minor: number
  note?: string
  decided_at?: string
  closed_at?: string
  created_at: string
  items: Array<{ order_item_id: string; title_snapshot: string; qty: number }> | null
}

export interface ReturnRequestBody {
  suborder_id: string
  reason: ReturnReason
  details: string
  items: Array<{ order_item_id: string; qty: number }>
}

export interface SellerSuborderView extends Suborder {
  order_reference: string
  buyer_id: string
  buyer_name: string
  /** Only on a pickup order under way. */
  buyer_phone?: string
  fulfillment_mode: FulfillmentMode
  payment_provider: string
  delivery_address: unknown
}

export interface Order {
  id: string
  reference: string
  buyer_id: string
  currency: CurrencyCode
  subtotal_minor: number
  shipping_minor: number
  total_minor: number
  status: OrderStatus
  fulfillment_mode: FulfillmentMode
  delivery_address: unknown
  payment_expires_at?: string
  cancel_reason?: string
  payment_intent?: PaymentIntentSummary
  suborders: Suborder[] | null
  created_at: string
  updated_at: string
}

export interface CheckoutResult {
  order: Order
  checkout_url?: string
  handoff_pins?: HandoffPINInfo[] | null
}

export interface ListOrdersOutputBody {
  orders: Order[] | null
  total: number
  limit: number
  offset: number
}

export interface SellerOrdersOutputBody {
  suborders: SellerSuborderView[] | null
  total: number
  limit: number
  offset: number
}

export interface SellerCancelInputBody {
  reason: string
  restock?: boolean
}

export interface SellerSuborderStatusInputBody {
  status: SellerSuborderNextStatus
  tracking_code?: string
}

export interface ConfirmDeliveryInputBody {
  explicit_confirm?: boolean
  handoff_pin?: string
}

// ---------------------------------------------------------------------------
// Ledger: Escrow, Wallet & Payouts
// ---------------------------------------------------------------------------

export interface EscrowHold {
  id: string
  suborder_id: string
  buyer_id: string
  seller_id: string
  currency: CurrencyCode
  gross_minor: number
  commission_minor: number
  seller_net_minor: number
  status: EscrowStatus
  capture_tx_id?: string
  release_tx_id?: string
  auto_release_at?: string
  disputed_at?: string
  released_at?: string
  created_at: string
  updated_at: string
}

export interface DisputeInputBody {
  reason: string
}

export interface WalletBalance {
  currency: CurrencyCode
  available_minor: number
  held_in_escrow_minor: number
  pending_payouts_minor: number
}

export interface BalancesOutputBody {
  balances: WalletBalance[] | null
}

export interface WalletBalances {
  balances: WalletBalance[] | null
}

export interface LedgerEntry {
  id: string
  transaction_id: string
  currency: CurrencyCode
  direction: WalletEntryDirection
  amount_minor: number
  reference_type: string
  reference_id?: string
  created_at: string
}

export type WalletEntryView = LedgerEntry

export interface WalletEntriesOutputBody {
  entries: LedgerEntry[] | null
  total: number
  limit: number
  offset: number
}

export interface Payout {
  id: string
  seller_id: string
  currency: CurrencyCode
  amount_minor: number
  destination_type: string
  destination_masked: string
  provider: string
  provider_ref?: string
  status: PayoutStatus
  idempotency_key: string
  ledger_tx_id?: string
  created_at: string
  updated_at: string
}

export type PayoutRequest = Payout

export interface CreatePayoutInputBody {
  currency: CurrencyCode
  amount_minor: number
  destination_type: string
  destination_masked: string
  provider?: string
}

export interface ListPayoutsOutputBody {
  payouts: Payout[] | null
  total: number
  limit: number
  offset: number
}

// ---------------------------------------------------------------------------
// Chat, Offers & Realtime SSE Events
// ---------------------------------------------------------------------------

export interface Person {
  id: string
  display_name: string
  avatar_url?: string
}

export interface Conversation {
  id: string
  listing_id: string
  listing_title?: string
  listing_photo_url?: string
  /** The person the signed-in user is talking to. */
  other?: Person
  last_message?: Message
  buyer_id: string
  seller_id: string
  buyer_unread_count: number
  seller_unread_count: number
  unread_count: number
  last_message_at?: string
  created_at: string
}

export interface ListConversationsOutputBody {
  conversations: Conversation[] | null
}

export interface CreateConversationInputBody {
  listing_id: string
}

export interface Message {
  id: string
  conversation_id: string
  sender_id: string
  kind: MessageKind
  body: string
  media_url?: string
  offer_id?: string
  /** The offer as it is now, not as it was when the message was sent. */
  offer?: Offer
  redacted: boolean
  created_at: string
}

export interface MessagePage {
  messages: Message[] | null
  has_more: boolean
  next_before?: string
}

export interface SendMessageInputBody {
  body?: string
  kind?: 'text' | 'image'
  media_url?: string
}

export interface Offer {
  id: string
  conversation_id: string
  listing_id: string
  buyer_id: string
  seller_id: string
  proposer_id: string
  parent_offer_id?: string
  amount_minor: number
  currency: CurrencyCode
  qty: number
  status: OfferStatus
  accepted_at?: string
  expires_at?: string
  created_at: string
  updated_at: string
}

export interface MakeOfferInputBody {
  amount_minor: number
  currency: CurrencyCode
  qty?: number
}

export interface CounterOfferInputBody {
  amount_minor: number
  currency?: CurrencyCode
  qty?: number
}

export interface OfferActionResult {
  offer: Offer
  message: Message
}

export interface AppNotification {
  id: string
  event: string
  title: string
  body: string
  href: string
  read: boolean
  created_at: string
}

export interface DeletionBlocker {
  code:
    | 'admin_account'
    | 'purchases_in_progress'
    | 'sales_in_progress'
    | 'returns_in_progress'
    | 'sales_still_returnable'
    | 'refunds_due'
    | 'deliveries_in_progress'
    | 'withdrawals_in_progress'
    | 'balance_to_withdraw'
    | 'commission_to_pay'
    | (string & {})
  count?: number
  amount_minor?: number
  currency?: CurrencyCode
  until?: string
}

export interface AccountDeletionStatus {
  can_delete: boolean
  blockers: DeletionBlocker[]
}

export interface SupportMessageInput {
  name: string
  contact: string
  subject: string
  body: string
}

export interface SupportMessage extends SupportMessageInput {
  id: string
  user_id?: string
  closed_at?: string
  created_at: string
}

export type RealtimeEventType =
  | 'message.created'
  | 'offer.created'
  | 'offer.countered'
  | 'offer.accepted'
  | 'offer.declined'
  | (string & {})

export interface RealtimeEvent {
  type: RealtimeEventType
  conversation_id?: string
  message?: Message
  offer?: Offer
  order_id?: string
  order_reference?: string
  suborder_id?: string
  status?: string
  timestamp: string
}

// ---------------------------------------------------------------------------
// Trust, Reviews, Favorites, Saved Searches, Blocks & Reports
// ---------------------------------------------------------------------------

export interface Review {
  id: string
  suborder_id: string
  reviewer_id: string
  reviewee_id: string
  role: ReviewRole
  rating: number
  comment: string
  reveal_deadline_at: string
  revealed_at?: string
  created_at: string
}

export interface SubmitReviewInputBody {
  rating: number
  comment?: string
}

export interface PublicReviewsPage {
  rating_avg_bp: number
  rating_count: number
  reviews: Review[] | null
}

export interface FavoriteItem {
  listing_id: string
  title: string
  slug: string
  seller_name: string
  photo_url?: string
  price_minor: number
  currency: CurrencyCode
  status: ListingStatus
  city: string
  created_at: string
}

export type Favorite = FavoriteItem

export interface ListFavoritesOutputBody {
  favorites: FavoriteItem[] | null
}

export interface SavedSearch {
  id: string
  user_id: string
  name: string
  query_params: Record<string, unknown>
  notify_enabled: boolean
  created_at: string
}

export interface CreateSavedSearchInputBody {
  name: string
  notify_enabled?: boolean
  query_params?: Record<string, unknown>
}

export interface ListSavedSearchesOutputBody {
  saved_searches: SavedSearch[] | null
}

export interface BlockedUser {
  blocked_id: string
  display_name: string
  created_at: string
}

export interface ListBlocksOutputBody {
  blocks: BlockedUser[] | null
}

export interface Report {
  id: string
  reporter_id: string
  target_type: ReportTargetType
  target_id: string
  reason: string
  details: string
  status: ReportStatus
  resolution_note?: string
  resolved_by?: string
  created_at: string
  updated_at: string
}

export interface AdminReport extends Report {
  /** The question reported, with its answer. */
  target_text?: string
}

export interface CreateReportInputBody {
  target_type: ReportTargetType
  target_id: string
  reason: string
  details?: string
}

export interface ListReportsOutputBody {
  reports: Report[] | null
}

// ---------------------------------------------------------------------------
// Admin, Audit Logs & System
// ---------------------------------------------------------------------------

export interface DashboardStats {
  users_count: number
  active_listings_count: number
  open_reports_count: number
  disputed_escrows_count: number
  pending_seller_upgrades_count: number
  pending_manual_payments_count: number
  pending_manual_payouts_count: number
  refunds_due_count: number
  open_returns_count: number
}

export type AdminReturnFilter = 'open' | 'refused' | 'closed' | 'all'

export interface AdminReturn {
  id: string
  order_id: string
  suborder_id: string
  order_reference: string
  buyer_id: string
  buyer_name: string
  seller_id: string
  store_name: string
  items: string
  reason: string
  details: string
  status: string
  currency: CurrencyCode
  amount_minor: number
  cash: boolean
  note?: string
  created_at: string
  decided_at?: string
  closed_at?: string
}

export interface AdminRefund {
  id: string
  order_id: string
  suborder_id?: string
  order_reference: string
  buyer_id: string
  buyer_name: string
  buyer_email?: string
  buyer_phone?: string
  currency: CurrencyCode
  amount_minor: number
  reason: string
  status: 'due' | 'sent' | (string & {})
  payment_ref?: string
  provider_ref?: string
  sent_at?: string
  created_at: string
  /** What the provider says it already returned on this order for something else. 0 when it gave no amount. */
  provider_returned_minor?: number
}

export type AdminDashboard = DashboardStats

export interface AuditLogEntry {
  id: number
  action: string
  actor_id?: string
  actor_role?: string
  resource_type: string
  resource_id?: string
  request_id?: string
  metadata: Record<string, unknown>
  created_at: string
}

export type AuditLog = AuditLogEntry

export interface ListAuditLogsOutputBody {
  audit_logs: AuditLogEntry[] | null
}

export interface ListUsersOutputBody {
  users: UserSummary[] | null
}

export interface UpdateUserStatusInputBody {
  status: 'active' | 'suspended' | 'banned'
  reason?: string
}

export interface ModerateListingInputBody {
  moderation_status: 'approved' | 'pending' | 'rejected'
  note?: string
  remove?: boolean
}

export interface ResolveReportInputBody {
  status: 'reviewing' | 'resolved' | 'dismissed'
  resolution_note?: string
}

export interface ResolveDisputeInputBody {
  decision: DisputeDecision
  idempotency_key?: string
  note?: string
}

export interface ConfirmPaymentInputBody {
  provider_ref: string
  idempotency_key?: string
}

export interface ConfirmPayoutInputBody {
  provider_ref: string
  idempotency_key?: string
}

export interface ActionConfirmation {
  ok: boolean
  resource_id: string
  action: string
  idempotency_key?: string
}

export interface AdminSellerSummary {
  user_id: string
  display_name: string
  email?: string
  phone?: string
  user_status: UserStatus
  tier: number
  verification_status: string
  business_name?: string
  tax_id_masked?: string
  country_code: string
  city?: string
  rating_avg_bp: number
  rating_count: number
  stores_count: number
  active_listings_count: number
  total_listings_count: number
  created_at: string
  updated_at: string
}

export interface ListAdminSellersOutputBody {
  sellers: AdminSellerSummary[] | null
}

export interface AdminUserStoreSummary {
  id: string
  slug: string
  name: string
  store_type: StoreType
  status: StoreStatus
  city?: string
  created_at: string
}

export interface AdminUserOrderSummary {
  id: string
  reference: string
  currency: CurrencyCode
  total_minor: number
  status: OrderStatus
  fulfillment_mode: FulfillmentMode
  created_at: string
}

export interface AdminUserDetail {
  user: UserSummary
  seller_profile?: AdminSellerSummary
  stores: AdminUserStoreSummary[] | null
  buyer_orders_count: number
  seller_suborders_count: number
  listings_count: number
  reports_filed_count: number
  reports_against_count: number
  active_sessions_count: number
  recent_orders: AdminUserOrderSummary[] | null
  recent_audit_logs: AuditLogEntry[] | null
}

export interface UpdateUserRolesInputBody {
  roles: UserRole[]
  reason?: string
}

export interface AdminOrderSummary {
  id: string
  reference: string
  buyer_id: string
  buyer_name: string
  buyer_email?: string
  buyer_phone?: string
  currency: CurrencyCode
  subtotal_minor: number
  shipping_minor: number
  total_minor: number
  status: OrderStatus
  fulfillment_mode: FulfillmentMode
  payment_provider?: string
  payment_status?: string
  payment_ref?: string
  buyer_reference?: string
  suborders_count: number
  created_at: string
  updated_at: string
}

export interface ListAdminOrdersOutputBody {
  orders: AdminOrderSummary[] | null
}

export interface AdminDisputeSummary {
  escrow_id: string
  suborder_id: string
  order_id: string
  order_reference: string
  buyer_id: string
  buyer_name: string
  seller_id: string
  seller_name: string
  store_name: string
  currency: CurrencyCode
  gross_minor: number
  commission_minor: number
  seller_net_minor: number
  escrow_status: string
  suborder_status: SuborderStatus
  reason?: string
  disputed_at?: string
  created_at: string
  updated_at: string
}

export interface ListAdminDisputesOutputBody {
  disputes: AdminDisputeSummary[] | null
}

export interface AdminPayoutSummary {
  id: string
  seller_id: string
  seller_name: string
  seller_email?: string
  seller_phone?: string
  seller_tier: number
  currency: CurrencyCode
  amount_minor: number
  destination_type: string
  destination_masked: string
  provider?: string
  provider_ref?: string
  status: string
  created_at: string
  updated_at: string
}

export interface ListAdminPayoutsOutputBody {
  payouts: AdminPayoutSummary[] | null
}

export interface AdminListingSummary {
  id: string
  slug: string
  title: string
  seller_id: string
  seller_name: string
  store_id: string
  store_name: string
  category_id: string
  category_slug: string
  category_name: string
  condition: ListingCondition
  listing_type: ListingType
  price_minor: number
  currency: CurrencyCode
  stock_qty: number
  city: string
  status: ListingStatus
  moderation_status: ModerationStatus
  primary_image_url?: string
  created_at: string
  updated_at: string
}

export interface ListAdminListingsOutputBody {
  listings: AdminListingSummary[] | null
}

export interface WebhookResult {
  received: boolean
  duplicate: boolean
  event_id: string
  status: string
}

export interface HealthOutputBody {
  status: string
  service: string
  version: string
}

export interface ReadyOutputBody {
  status: string
  database: string
}

export interface PaymentMethodInfo {
  code: string
  label: string
  type: string
  supports_payout: boolean
  currencies?: CurrencyCode[] | null
}

export interface PaymentMethodsOutputBody {
  methods: PaymentMethodInfo[] | null
}
