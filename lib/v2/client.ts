import type {
  AccountDeletionStatus,
  ActionConfirmation,
  ActivateRequestBody,
  ActivateResponse,
  AddCartItemInputBody,
  AddressesOutputBody,
  AdminRefund,
  AdminReport,
  AdminReturn,
  AdminReturnFilter,
  AdminUserDetail,
  AppNotification,
  BalancesOutputBody,
  CartView,
  Category,
  CheckoutPreview,
  CheckoutResult,
  ConfirmDeliveryInputBody,
  ConfirmPaymentInputBody,
  ConfirmPayoutInputBody,
  Conversation,
  CounterOfferInputBody,
  CreateAddressInputBody,
  CreateCategoryInputBody,
  CreateConversationInputBody,
  CreateListingInputBody,
  CreateOrderInputBody,
  CreatePayoutInputBody,
  CreateReportInputBody,
  CreateSavedSearchInputBody,
  CreateStoreRequestBody,
  CurrencyCode,
  DashboardStats,
  Delivery,
  DeliveryAddress,
  DeliveryLink,
  DeliveryRate,
  DirectItem,
  DisputeInputBody,
  EscrowHold,
  FollowedSeller,
  FulfillmentMode,
  HandoffPINInfo,
  ListAdminDisputesOutputBody,
  ListAdminListingsOutputBody,
  ListAdminOrdersOutputBody,
  ListAdminPayoutsOutputBody,
  ListAdminSellersOutputBody,
  ListAuditLogsOutputBody,
  ListBlocksOutputBody,
  ListCategoriesOutputBody,
  ListConversationsOutputBody,
  ListFavoritesOutputBody,
  Listing,
  ListingDetail,
  ListingMedia,
  ListingModerationResult,
  ListingPage,
  ListingQuestion,
  ListingSearchParams,
  ListingSummary,
  ListOrdersOutputBody,
  ListPayoutsOutputBody,
  ListReportsOutputBody,
  ListSavedSearchesOutputBody,
  ListStoresOutputBody,
  ListUsersOutputBody,
  LoginMethods,
  LoginRequestBody,
  LogoutAllOutputBody,
  LogoutOutputBody,
  MakeOfferInputBody,
  Message,
  MessagePage,
  ModerateListingInputBody,
  OfferActionResult,
  Order,
  OrderReturn,
  OtpSendRequestBody,
  OTPSendResult,
  OtpVerifyRequestBody,
  PatchAddressInputBody,
  PaymentMethodsOutputBody,
  Payout,
  ProblemDetailItem,
  ProblemDetails,
  PublicReviewsPage,
  PublicSellerProfile,
  PublicStoreView,
  RealtimeEvent,
  ReceivedQuestion,
  RegisterRequestBody,
  RegistrationProof,
  RelistListingInputBody,
  Report,
  ReportStatus,
  ReportTargetType,
  ResolveDisputeInputBody,
  ResolveReportInputBody,
  ReturnRequestBody,
  Review,
  RevokeSessionOutputBody,
  SanitizedAuthResult,
  SavedSearch,
  SellerAnswers,
  SellerCancelInputBody,
  SellerDesk,
  SellerFile,
  SellerFileDecision,
  SellerFileKind,
  SellerFileQueue,
  SellerFileReview,
  SellerFileSummary,
  SellerMeResponse,
  SellerOrdersOutputBody,
  SellerPaperKind,
  SellerSuborderStatusInputBody,
  SellerSuborderView,
  SendMessageInputBody,
  SessionsListOutputBody,
  Store,
  SubmitReviewInputBody,
  Suborder,
  Suggestions,
  SupportMessage,
  SupportMessageInput,
  UpdateCartItemInputBody,
  UpdateCategoryInputBody,
  UpdateListingInputBody,
  UpdateMeRequestBody,
  UpdateSellerMeRequestBody,
  UpdateStoreRequestBody,
  UpdateUserRolesInputBody,
  UpdateUserStatusInputBody,
  User,
  UserSummary,
  WalletEntriesOutputBody,
} from './types'
import { NETWORK_ERROR, errorMessage } from './error-messages'

/** `message` is written for the person using the site, `problem` keeps the answer of the API. */
export class V2ApiError extends Error {
  readonly status: number
  readonly problem: ProblemDetails
  readonly errors: ProblemDetailItem[]
  readonly requestId?: string

  constructor(status: number, problem: ProblemDetails, requestId?: string) {
    super(errorMessage(status, problem))
    this.name = 'V2ApiError'
    this.status = status
    this.problem = problem
    this.errors = problem.errors ?? []
    this.requestId = requestId
  }
}

export function createIdempotencyKey(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }
  const bytes = new Uint8Array(16)
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256)
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

type QueryValue = string | number | boolean | undefined | null

export interface V2RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  query?: Record<string, QueryValue>
  idempotencyKey?: string
  /** Set true to automatically generate a fresh Idempotency-Key header. */
  idempotent?: boolean
  requestId?: string
  headers?: Record<string, string>
  signal?: AbortSignal
  cache?: RequestCache
}

function buildApiPath(basePrefix: '/api/v2' | '/api/auth', path: string, query?: Record<string, QueryValue>): string {
  const clean = path.replace(/^\/+/, '')
  const url = `${basePrefix}/${clean}`
  if (!query) return url
  const params = new URLSearchParams()
  for (const [key, val] of Object.entries(query)) {
    if (val !== undefined && val !== null && val !== '') {
      params.set(key, String(val))
    }
  }
  const qs = params.toString()
  return qs ? `${url}?${qs}` : url
}

async function parseProblemResponse(res: Response): Promise<ProblemDetails> {
  const text = await res.text().catch(() => '')
  if (text) {
    try {
      const parsed = JSON.parse(text) as Record<string, unknown>
      if (parsed && typeof parsed === 'object') {
        return {
          type: typeof parsed.type === 'string' ? parsed.type : 'about:blank',
          title: typeof parsed.title === 'string' ? parsed.title : res.statusText || 'Error',
          status: typeof parsed.status === 'number' ? parsed.status : res.status,
          detail:
            typeof parsed.detail === 'string'
              ? parsed.detail
              : typeof parsed.message === 'string'
                ? parsed.message
                : undefined,
          instance: typeof parsed.instance === 'string' ? parsed.instance : undefined,
          errors: Array.isArray(parsed.errors) ? (parsed.errors as ProblemDetailItem[]) : null,
        }
      }
    } catch {
      return {
        type: 'about:blank',
        title: res.statusText || 'Error',
        status: res.status,
        detail: text.slice(0, 500),
      }
    }
  }
  return {
    type: 'about:blank',
    title: res.statusText || 'Error',
    status: res.status,
  }
}

async function bffFetch<T>(
  basePrefix: '/api/v2' | '/api/auth',
  path: string,
  opts: V2RequestOptions = {},
): Promise<T> {
  const isForm = typeof FormData !== 'undefined' && opts.body instanceof FormData
  const headers: Record<string, string> = {
    Accept: 'application/json, application/problem+json',
    ...opts.headers,
  }

  if (!isForm && opts.body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }
  if (opts.idempotencyKey) {
    headers['Idempotency-Key'] = opts.idempotencyKey
  } else if (opts.idempotent) {
    headers['Idempotency-Key'] = createIdempotencyKey()
  }
  if (opts.requestId) {
    headers['X-Request-ID'] = opts.requestId
  }

  const init: RequestInit = {
    method: opts.method ?? 'GET',
    headers,
    credentials: 'same-origin',
    signal: opts.signal,
    cache: opts.cache ?? 'no-store',
  }

  if (opts.body !== undefined) {
    init.body = isForm ? (opts.body as FormData) : JSON.stringify(opts.body)
  }

  const res = await fetch(buildApiPath(basePrefix, path, opts.query), init).catch((err: unknown) => {
    if (opts.signal?.aborted) throw err
    throw new Error(NETWORK_ERROR, { cause: err })
  })

  if (!res.ok) {
    const problem = await parseProblemResponse(res)
    throw new V2ApiError(res.status, problem, res.headers.get('x-request-id') ?? undefined)
  }

  if (res.status === 204 || res.headers.get('content-length') === '0') {
    return undefined as T
  }

  const contentType = res.headers.get('content-type') || ''
  if (contentType.includes('json')) {
    return (await res.json()) as T
  }

  const text = await res.text()
  return (text ? (JSON.parse(text) as T) : undefined) as T
}

export function v2Fetch<T = unknown>(path: string, opts?: V2RequestOptions): Promise<T> {
  return bffFetch<T>('/api/v2', path, opts)
}

function authBffFetch<T = unknown>(path: string, opts?: V2RequestOptions): Promise<T> {
  return bffFetch<T>('/api/auth', path, opts)
}

export async function v2UploadListingMedia(
  listingId: string,
  file: File,
  opts?: { isPrimary?: boolean; sortOrder?: number; signal?: AbortSignal },
): Promise<ListingMedia> {
  const form = new FormData()
  form.append('file', file)
  if (opts?.isPrimary !== undefined) {
    form.append('is_primary', opts.isPrimary ? 'true' : 'false')
  }
  if (opts?.sortOrder !== undefined) {
    form.append('sort_order', String(opts.sortOrder))
  }
  return v2Fetch<ListingMedia>(`listings/${encodeURIComponent(listingId)}/media`, {
    method: 'POST',
    body: form,
    signal: opts?.signal,
  })
}

export interface EventSubscriptionHandlers {
  onEvent: (event: RealtimeEvent) => void
  onOpen?: () => void
  onError?: (error: Event) => void
}

/**
 * Opens a same-origin EventSource against /api/v2/events (authenticated via HttpOnly cookie).
 * Returns an unsubscribe callback that closes the stream cleanly.
 */
export function subscribeV2Events(handlers: EventSubscriptionHandlers): () => void {
  if (typeof EventSource === 'undefined') {
    return () => {}
  }

  const source = new EventSource('/api/v2/events', { withCredentials: true })

  source.onopen = () => {
    handlers.onOpen?.()
  }

  source.onmessage = (msg) => {
    if (!msg.data) return
    try {
      const parsed = JSON.parse(msg.data) as RealtimeEvent
      if (parsed && typeof parsed.type === 'string') {
        handlers.onEvent(parsed)
      }
    } catch {
      // Ignore malformed SSE frames.
    }
  }

  source.onerror = (err) => {
    handlers.onError?.(err)
  }

  return () => {
    source.close()
  }
}

// ---------------------------------------------------------------------------
// Typed domain API namespaces
// ---------------------------------------------------------------------------

export const v2Auth = {
  register: (body: RegisterRequestBody) =>
    authBffFetch<SanitizedAuthResult>('register', { method: 'POST', body }),
  proveContact: (body: Omit<OtpVerifyRequestBody, 'purpose' | 'display_name'>) =>
    authBffFetch<RegistrationProof>('register/verify', { method: 'POST', body }),
  login: (body: LoginRequestBody) =>
    authBffFetch<SanitizedAuthResult>('login', { method: 'POST', body }),
  sendOtp: (body: OtpSendRequestBody) =>
    authBffFetch<OTPSendResult>('otp/send', { method: 'POST', body }),
  verifyOtp: (body: OtpVerifyRequestBody) =>
    authBffFetch<SanitizedAuthResult>('otp/verify', { method: 'POST', body }),
  methods: () => v2Fetch<LoginMethods>('auth/methods'),
  changePassword: (body: { current_password?: string; new_password: string }) =>
    v2Fetch<{ closed_sessions: number }>('me/password', { method: 'POST', body }),
  logout: () => authBffFetch<LogoutOutputBody>('logout', { method: 'POST' }),
  logoutAll: () => authBffFetch<LogoutAllOutputBody>('logout-all', { method: 'POST' }),
  session: () => authBffFetch<{ authenticated: boolean; user: User | null }>('session'),
  me: () => v2Fetch<User>('me'),
  updateMe: (body: UpdateMeRequestBody) => v2Fetch<User>('me', { method: 'PATCH', body }),
  listSessions: () => v2Fetch<SessionsListOutputBody>('auth/sessions'),
  revokeSession: (id: string) =>
    v2Fetch<RevokeSessionOutputBody>(`auth/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
}

export const v2Account = {
  deletionStatus: () => v2Fetch<AccountDeletionStatus>('me/deletion'),
  delete: (password?: string) =>
    v2Fetch<void>('me/deletion', { method: 'POST', body: { current_password: password } }),
}

export const v2Support = {
  send: (body: SupportMessageInput) => v2Fetch<void>('support/messages', { method: 'POST', body }),
}

export const v2Notifications = {
  list: () => v2Fetch<{ notifications: AppNotification[] | null; unread_count: number }>('notifications'),
  /** An empty list marks every notification as read. */
  markRead: (ids: string[]) => v2Fetch<void>('notifications/read', { method: 'POST', body: { ids } }),
}

export const v2Sellers = {
  me: () => v2Fetch<SellerMeResponse>('sellers/me'),
  updateMe: (body: UpdateSellerMeRequestBody) =>
    v2Fetch<SellerMeResponse>('sellers/me', { method: 'PATCH', body }),
  activate: (body: ActivateRequestBody = {}) =>
    v2Fetch<ActivateResponse>('sellers/activate', { method: 'POST', body }),
  getPublic: (userId: string) =>
    v2Fetch<PublicSellerProfile>(`sellers/${encodeURIComponent(userId)}`),
}

/** The file somebody opens to sell: what they answer, the papers they photograph, and the reply. */
export const v2SellerFile = {
  desk: () => v2Fetch<SellerDesk>('seller/file'),
  open: (kind: SellerFileKind) => v2Fetch<SellerFile>('seller/file', { method: 'POST', body: { kind } }),
  /** Each section sent replaces the one kept, the others do not change. */
  save: (body: Partial<SellerAnswers>) => v2Fetch<SellerFile>('seller/file', { method: 'PATCH', body }),
  putPaper: (kind: SellerPaperKind, photo: Blob) => {
    const form = new FormData()
    form.append('file', photo, kind)
    return v2Fetch<SellerFile>(`seller/file/papers/${kind}`, { method: 'PUT', body: form })
  },
  send: () => v2Fetch<SellerFile>('seller/file/send', { method: 'POST', body: { accept_rules: true } }),
  withdraw: () => v2Fetch<SellerFile>('seller/file/withdraw', { method: 'POST' }),
}

export const v2Stores = {
  listMine: () => v2Fetch<ListStoresOutputBody>('stores'),
  create: (body: CreateStoreRequestBody) => v2Fetch<Store>('stores', { method: 'POST', body }),
  getPublicBySlug: (slug: string) => v2Fetch<PublicStoreView>(`stores/${encodeURIComponent(slug)}`),
  update: (id: string, body: UpdateStoreRequestBody) =>
    v2Fetch<Store>(`stores/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
  deliveryRates: (id: string) =>
    v2Fetch<{ rates: DeliveryRate[] | null }>(`stores/${encodeURIComponent(id)}/delivery-rates`),
  setDeliveryRates: (id: string, rates: DeliveryRate[]) =>
    v2Fetch<{ rates: DeliveryRate[] | null }>(`stores/${encodeURIComponent(id)}/delivery-rates`, {
      method: 'PUT',
      body: { rates },
    }),
}

export const v2Catalog = {
  listCategories: (includeInactive?: boolean) =>
    v2Fetch<ListCategoriesOutputBody>('categories', {
      query: includeInactive ? { include_inactive: true } : undefined,
    }),
  createCategory: (body: CreateCategoryInputBody) =>
    v2Fetch<Category>('categories', { method: 'POST', body }),
  updateCategory: (id: string, body: UpdateCategoryInputBody) =>
    v2Fetch<Category>(`categories/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
  searchListings: (params?: ListingSearchParams) =>
    v2Fetch<ListingPage>('listings', { query: params as Record<string, QueryValue> | undefined }),
  getListing: (idOrSlug: string) =>
    v2Fetch<ListingDetail>(`listings/${encodeURIComponent(idOrSlug)}`),
  listMyListings: (params?: { status?: string; limit?: number; offset?: number }) =>
    v2Fetch<ListingPage>('my/listings', { query: params }),
  createListing: (body: CreateListingInputBody) =>
    v2Fetch<Listing>('listings', { method: 'POST', body }),
  updateListing: (id: string, body: UpdateListingInputBody) =>
    v2Fetch<Listing>(`listings/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
  promotions: (params?: { limit?: number; offset?: number }) =>
    v2Fetch<ListingPage>('promotions', { query: params }),
  startPromotion: (id: string, body: { price_minor: number; ends_at: string }) =>
    v2Fetch<Listing>(`listings/${encodeURIComponent(id)}/promotion`, { method: 'PUT', body }),
  endPromotion: (id: string) =>
    v2Fetch<Listing>(`listings/${encodeURIComponent(id)}/promotion`, { method: 'DELETE' }),
  deleteListing: (id: string) =>
    v2Fetch<void>(`listings/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  publishListing: (id: string) =>
    v2Fetch<Listing>(`listings/${encodeURIComponent(id)}/publish`, { method: 'POST' }),
  markListingSold: (id: string) =>
    v2Fetch<Listing>(`listings/${encodeURIComponent(id)}/mark-sold`, { method: 'POST' }),
  relistListing: (id: string, body?: RelistListingInputBody) =>
    v2Fetch<Listing>(`listings/${encodeURIComponent(id)}/relist`, { method: 'POST', body }),
  uploadMedia: v2UploadListingMedia,
  deleteMedia: (listingId: string, mediaId: string) =>
    v2Fetch<void>(
      `listings/${encodeURIComponent(listingId)}/media/${encodeURIComponent(mediaId)}`,
      { method: 'DELETE' },
    ),
}

export const v2Suggest = {
  recordView: (listingId: string) => v2Fetch<void>(`listings/${encodeURIComponent(listingId)}/view`, { method: 'POST' }),
  recordSearch: (query: string) => v2Fetch<void>('me/searches', { method: 'POST', body: { query } }),
  forMe: (limit: number) => v2Fetch<Suggestions>('me/suggestions', { query: { limit } }),
  recentlyViewed: (limit: number) => v2Fetch<{ items: ListingSummary[] | null }>('me/recently-viewed', { query: { limit } }),
  setEnabled: (enabled: boolean) => v2Fetch<void>('me/suggestions', { method: 'PUT', body: { enabled } }),
  eraseHistory: () => v2Fetch<void>('me/history', { method: 'DELETE' }),
}

export const v2Questions = {
  list: (listingId: string, params?: { limit?: number; offset?: number }) =>
    v2Fetch<{ questions: ListingQuestion[] | null; total: number }>(
      `listings/${encodeURIComponent(listingId)}/questions`,
      { query: params },
    ),
  ask: (listingId: string, question: string) =>
    v2Fetch<ListingQuestion>(`listings/${encodeURIComponent(listingId)}/questions`, {
      method: 'POST',
      body: { question },
    }),
  answer: (id: string, answer: string) =>
    v2Fetch<ListingQuestion>(`questions/${encodeURIComponent(id)}/answer`, { method: 'PUT', body: { answer } }),
  remove: (id: string) => v2Fetch<void>(`questions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  received: (params: { answered: boolean; limit?: number; offset?: number }) =>
    v2Fetch<{ questions: ReceivedQuestion[] | null; total: number }>('seller/questions', { query: params }),
}

const cartLinePath = (listingId: string, variantId?: string) =>
  `cart/items/${encodeURIComponent(listingId)}${variantId ? `?variant_id=${encodeURIComponent(variantId)}` : ''}`

export const v2Cart = {
  get: () => v2Fetch<CartView>('cart'),
  addItem: (body: AddCartItemInputBody) => v2Fetch<CartView>('cart/items', { method: 'POST', body }),
  updateItem: (listingId: string, variantId: string | undefined, body: UpdateCartItemInputBody) =>
    v2Fetch<CartView>(cartLinePath(listingId, variantId), { method: 'PATCH', body }),
  removeItem: (listingId: string, variantId?: string) =>
    v2Fetch<CartView>(cartLinePath(listingId, variantId), { method: 'DELETE' }),
}

export const v2Addresses = {
  list: () => v2Fetch<AddressesOutputBody>('addresses'),
  create: (body: CreateAddressInputBody) =>
    v2Fetch<DeliveryAddress>('addresses', { method: 'POST', body }),
  update: (id: string, body: PatchAddressInputBody) =>
    v2Fetch<DeliveryAddress>(`addresses/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
  remove: (id: string) =>
    v2Fetch<void>(`addresses/${encodeURIComponent(id)}`, { method: 'DELETE' }),
}

export const v2PaymentMethods = {
  list: () => v2Fetch<PaymentMethodsOutputBody>('payment-methods'),
}

export const v2Checkout = {
  /** Prices the cart, or one article bought at once. */
  preview: (item: DirectItem | undefined, fulfillmentMode?: FulfillmentMode, addressId?: string) =>
    v2Fetch<CheckoutPreview>('checkout/preview', {
      method: 'POST',
      query: { ...item, fulfillment_mode: fulfillmentMode, delivery_address_id: addressId || undefined },
    }),
  createOrder: (body: CreateOrderInputBody, idempotencyKey?: string) =>
    v2Fetch<CheckoutResult>('checkout/orders', {
      method: 'POST',
      body,
      idempotencyKey: idempotencyKey ?? createIdempotencyKey(),
    }),
}

export const v2Orders = {
  list: (params?: { limit?: number; offset?: number }) =>
    v2Fetch<ListOrdersOutputBody>('orders', { query: params }),
  get: (id: string) => v2Fetch<Order>(`orders/${encodeURIComponent(id)}`),
  cancel: (id: string) => v2Fetch<Order>(`orders/${encodeURIComponent(id)}/cancel`, { method: 'POST' }),
  declarePayment: (id: string, reference: string) =>
    v2Fetch<Order>(`orders/${encodeURIComponent(id)}/payment-reference`, {
      method: 'POST',
      body: { reference },
    }),
  handoffPin: (suborderId: string) =>
    v2Fetch<HandoffPINInfo>(`orders/${encodeURIComponent(suborderId)}/handoff-pin`),
  confirmDelivery: (suborderId: string, body: ConfirmDeliveryInputBody) =>
    v2Fetch<Suborder>(`orders/${encodeURIComponent(suborderId)}/confirm-delivery`, {
      method: 'POST',
      body,
    }),
}

export const v2SellerOrders = {
  list: (params?: { status?: string; limit?: number; offset?: number }) =>
    v2Fetch<SellerOrdersOutputBody>('seller/orders', { query: params }),
  get: (suborderId: string) => v2Fetch<SellerSuborderView>(`seller/orders/${encodeURIComponent(suborderId)}`),
  updateStatus: (suborderId: string, body: SellerSuborderStatusInputBody) =>
    v2Fetch<Suborder>(`seller/orders/${encodeURIComponent(suborderId)}/status`, {
      method: 'POST',
      body,
    }),
  confirmHandoff: (suborderId: string, handoffPin: string) =>
    v2Fetch<Suborder>(`seller/orders/${encodeURIComponent(suborderId)}/confirm-handoff`, {
      method: 'POST',
      body: { handoff_pin: handoffPin },
    }),
  cancel: (suborderId: string, body: SellerCancelInputBody) =>
    v2Fetch<Suborder>(`seller/orders/${encodeURIComponent(suborderId)}/cancel`, {
      method: 'POST',
      body,
    }),
}

export const v2Deliveries = {
  share: (suborderId: string) =>
    v2Fetch<DeliveryLink>(`seller/orders/${encodeURIComponent(suborderId)}/courier`, { method: 'POST' }),
  withdraw: (suborderId: string) =>
    v2Fetch<void>(`seller/orders/${encodeURIComponent(suborderId)}/courier`, { method: 'DELETE' }),
  claim: (code: string) => v2Fetch<Delivery>('deliveries/claim', { method: 'POST', body: { code } }),
  /** Those in progress first. */
  list: async () => (await v2Fetch<{ deliveries: Delivery[] | null }>('deliveries')).deliveries ?? [],
  get: (id: string) => v2Fetch<Delivery>(`deliveries/${encodeURIComponent(id)}`),
  confirm: (id: string, pin: string) =>
    v2Fetch<Delivery>(`deliveries/${encodeURIComponent(id)}/confirm`, {
      method: 'POST',
      body: { handoff_pin: pin },
    }),
}

export const v2Returns = {
  request: (body: ReturnRequestBody) => v2Fetch<OrderReturn>('returns', { method: 'POST', body }),
  cancel: (id: string) =>
    v2Fetch<OrderReturn>(`returns/${encodeURIComponent(id)}/cancel`, { method: 'POST' }),
  accept: (id: string) =>
    v2Fetch<OrderReturn>(`seller/returns/${encodeURIComponent(id)}/accept`, { method: 'POST' }),
  refuse: (id: string, note: string) =>
    v2Fetch<OrderReturn>(`seller/returns/${encodeURIComponent(id)}/refuse`, { method: 'POST', body: { note } }),
  received: (id: string) =>
    v2Fetch<OrderReturn>(`seller/returns/${encodeURIComponent(id)}/received`, { method: 'POST' }),
}

export const v2Escrow = {
  get: (suborderId: string) => v2Fetch<EscrowHold>(`escrow/${encodeURIComponent(suborderId)}`),
  openDispute: (suborderId: string, body: DisputeInputBody) =>
    v2Fetch<EscrowHold>(`escrow/${encodeURIComponent(suborderId)}/dispute`, {
      method: 'POST',
      body,
    }),
}

export const v2Wallet = {
  balances: () => v2Fetch<BalancesOutputBody>('wallet/balances'),
  entries: (params?: { currency?: CurrencyCode; limit?: number; offset?: number }) =>
    v2Fetch<WalletEntriesOutputBody>('wallet/entries', { query: params }),
  listPayouts: (params?: { limit?: number; offset?: number }) =>
    v2Fetch<ListPayoutsOutputBody>('payouts', { query: params }),
  createPayout: (body: CreatePayoutInputBody, idempotencyKey?: string) =>
    v2Fetch<Payout>('payouts', {
      method: 'POST',
      body,
      idempotencyKey: idempotencyKey ?? createIdempotencyKey(),
    }),
}

export const v2Chat = {
  listConversations: (params?: { limit?: number; offset?: number }) =>
    v2Fetch<ListConversationsOutputBody>('conversations', { query: params }),
  startConversation: (body: CreateConversationInputBody) =>
    v2Fetch<Conversation>('conversations', { method: 'POST', body }),
  listMessages: (conversationId: string, params?: { before?: string; limit?: number }) =>
    v2Fetch<MessagePage>(`conversations/${encodeURIComponent(conversationId)}/messages`, {
      query: params,
    }),
  sendMessage: (conversationId: string, body: SendMessageInputBody) =>
    v2Fetch<Message>(`conversations/${encodeURIComponent(conversationId)}/messages`, {
      method: 'POST',
      body,
    }),
  markRead: (conversationId: string) =>
    v2Fetch<void>(`conversations/${encodeURIComponent(conversationId)}/read`, { method: 'POST' }),
  makeOffer: (conversationId: string, body: MakeOfferInputBody) =>
    v2Fetch<OfferActionResult>(`conversations/${encodeURIComponent(conversationId)}/offers`, {
      method: 'POST',
      body,
    }),
  acceptOffer: (offerId: string) =>
    v2Fetch<OfferActionResult>(`offers/${encodeURIComponent(offerId)}/accept`, { method: 'POST' }),
  declineOffer: (offerId: string) =>
    v2Fetch<OfferActionResult>(`offers/${encodeURIComponent(offerId)}/decline`, { method: 'POST' }),
  counterOffer: (offerId: string, body: CounterOfferInputBody) =>
    v2Fetch<OfferActionResult>(`offers/${encodeURIComponent(offerId)}/counter`, {
      method: 'POST',
      body,
    }),
}

export const v2Trust = {
  listFavorites: (params?: { limit?: number; offset?: number }) =>
    v2Fetch<ListFavoritesOutputBody>('favorites', { query: params }),
  addFavorite: (listingId: string) =>
    v2Fetch<void>(`favorites/${encodeURIComponent(listingId)}`, { method: 'PUT' }),
  removeFavorite: (listingId: string) =>
    v2Fetch<void>(`favorites/${encodeURIComponent(listingId)}`, { method: 'DELETE' }),
  listSavedSearches: (params?: { limit?: number; offset?: number }) =>
    v2Fetch<ListSavedSearchesOutputBody>('saved-searches', { query: params }),
  createSavedSearch: (body: CreateSavedSearchInputBody) =>
    v2Fetch<SavedSearch>('saved-searches', { method: 'POST', body }),
  setSearchAlerts: (id: string, notify_enabled: boolean) =>
    v2Fetch<SavedSearch>(`saved-searches/${encodeURIComponent(id)}`, { method: 'PATCH', body: { notify_enabled } }),
  listFollowedSellers: () => v2Fetch<{ sellers: FollowedSeller[] | null }>('followed-sellers'),
  followSeller: (sellerId: string) =>
    v2Fetch<void>(`followed-sellers/${encodeURIComponent(sellerId)}`, { method: 'PUT' }),
  unfollowSeller: (sellerId: string) =>
    v2Fetch<void>(`followed-sellers/${encodeURIComponent(sellerId)}`, { method: 'DELETE' }),
  deleteSavedSearch: (id: string) =>
    v2Fetch<void>(`saved-searches/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  listBlocks: () => v2Fetch<ListBlocksOutputBody>('blocks'),
  blockUser: (userId: string) =>
    v2Fetch<void>(`blocks/${encodeURIComponent(userId)}`, { method: 'PUT' }),
  unblockUser: (userId: string) =>
    v2Fetch<void>(`blocks/${encodeURIComponent(userId)}`, { method: 'DELETE' }),
  createReport: (body: CreateReportInputBody) =>
    v2Fetch<Report>('reports', { method: 'POST', body }),
  listMyReports: (params?: { limit?: number; offset?: number }) =>
    v2Fetch<ListReportsOutputBody>('reports/mine', { query: params }),
  submitReview: (suborderId: string, body: SubmitReviewInputBody) =>
    v2Fetch<Review>(`suborders/${encodeURIComponent(suborderId)}/reviews`, {
      method: 'POST',
      body,
    }),
  listUserReviews: (
    userId: string,
    params?: { role?: 'buyer_to_seller' | 'seller_to_buyer'; limit?: number; offset?: number },
  ) => v2Fetch<PublicReviewsPage>(`users/${encodeURIComponent(userId)}/reviews`, { query: params }),
}

export const v2Admin = {
  dashboard: () => v2Fetch<DashboardStats>('admin/dashboard'),
  listSupportMessages: (params: { status: 'open' | 'closed'; limit?: number; offset?: number }) =>
    v2Fetch<{ messages: SupportMessage[] | null; open_count: number }>('admin/support/messages', {
      query: params,
    }),
  setSupportMessageClosed: (id: string, closed: boolean) =>
    v2Fetch<void>(`admin/support/messages/${encodeURIComponent(id)}/status`, {
      method: 'POST',
      body: { closed },
    }),
  listUsers: (params?: { status?: string; q?: string; limit?: number; offset?: number }) =>
    v2Fetch<ListUsersOutputBody>('admin/users', { query: params }),
  updateUserStatus: (id: string, body: UpdateUserStatusInputBody) =>
    v2Fetch<UserSummary>(`admin/users/${encodeURIComponent(id)}/status`, { method: 'PATCH', body }),
  listSellerFiles: (params: { status: SellerFileQueue; limit?: number; offset?: number }) =>
    v2Fetch<{ items: SellerFileSummary[]; total: number }>('admin/seller-files', { query: params }),
  sellerFile: (id: string) => v2Fetch<SellerFileReview>(`admin/seller-files/${encodeURIComponent(id)}`),
  takeSellerFile: (id: string) =>
    v2Fetch<SellerFileReview>(`admin/seller-files/${encodeURIComponent(id)}/take`, { method: 'POST' }),
  decideSellerFile: (id: string, body: SellerFileDecision) =>
    v2Fetch<SellerFileReview>(`admin/seller-files/${encodeURIComponent(id)}/decision`, { method: 'POST', body }),
  removeSellerBadge: (userId: string, note: string) =>
    v2Fetch<{ user_id: string; tier: number; verification_status: string }>(
      `admin/sellers/${encodeURIComponent(userId)}/remove-badge`,
      { method: 'POST', body: { note } },
    ),
  moderateListing: (id: string, body: ModerateListingInputBody) =>
    v2Fetch<ListingModerationResult>(`admin/listings/${encodeURIComponent(id)}/moderate`, {
      method: 'POST',
      body,
    }),
  hideQuestion: (id: string, hidden: boolean, note?: string) =>
    v2Fetch<void>(`admin/questions/${encodeURIComponent(id)}/moderate`, { method: 'POST', body: { hidden, note } }),
  listReports: (params?: {
    status?: ReportStatus
    target_type?: ReportTargetType
    limit?: number
    offset?: number
  }) => v2Fetch<{ reports: AdminReport[] | null }>('admin/reports', { query: params }),
  resolveReport: (id: string, body: ResolveReportInputBody) =>
    v2Fetch<AdminReport>(`admin/reports/${encodeURIComponent(id)}/resolve`, {
      method: 'POST',
      body,
    }),
  resolveDispute: (suborderId: string, body: ResolveDisputeInputBody, idempotencyKey?: string) =>
    v2Fetch<ActionConfirmation>(`admin/disputes/${encodeURIComponent(suborderId)}/resolve`, {
      method: 'POST',
      body,
      idempotencyKey: idempotencyKey ?? createIdempotencyKey(),
    }),
  confirmOrderPayment: (orderId: string, body: ConfirmPaymentInputBody, idempotencyKey?: string) =>
    v2Fetch<ActionConfirmation>(`admin/orders/${encodeURIComponent(orderId)}/confirm-payment`, {
      method: 'POST',
      body,
      idempotencyKey: idempotencyKey ?? createIdempotencyKey(),
    }),
  confirmPayout: (payoutId: string, body: ConfirmPayoutInputBody, idempotencyKey?: string) =>
    v2Fetch<ActionConfirmation>(`admin/payouts/${encodeURIComponent(payoutId)}/confirm`, {
      method: 'POST',
      body,
      idempotencyKey: idempotencyKey ?? createIdempotencyKey(),
    }),
  /** Refuses a payout that was not sent: the seller gets the money back in the wallet. */
  rejectPayout: (payoutId: string, reason: string) =>
    v2Fetch<ActionConfirmation>(`admin/payouts/${encodeURIComponent(payoutId)}/reject`, {
      method: 'POST',
      body: { reason },
    }),
  listAuditLogs: (params?: {
    actor_id?: string
    resource_type?: string
    resource_id?: string
    action?: string
    limit?: number
    offset?: number
  }) => v2Fetch<ListAuditLogsOutputBody>('admin/audit-logs', { query: params }),
  getUserDetail: (id: string) =>
    v2Fetch<AdminUserDetail>(`admin/users/${encodeURIComponent(id)}`),
  updateUserRoles: (id: string, body: UpdateUserRolesInputBody) =>
    v2Fetch<UserSummary>(`admin/users/${encodeURIComponent(id)}/roles`, { method: 'PATCH', body }),
  listSellers: (params?: {
    verification_status?: string
    tier?: number
    city?: string
    q?: string
    limit?: number
    offset?: number
  }) => v2Fetch<ListAdminSellersOutputBody>('admin/sellers', { query: params }),
  listOrders: (params?: {
    status?: string
    payment_provider?: string
    payment_status?: string
    q?: string
    limit?: number
    offset?: number
  }) => v2Fetch<ListAdminOrdersOutputBody>('admin/orders', { query: params }),
  listDisputes: (params?: {
    status?: string
    q?: string
    limit?: number
    offset?: number
  }) => v2Fetch<ListAdminDisputesOutputBody>('admin/disputes', { query: params }),
  listRefunds: (params?: { status?: 'due' | 'sent' | 'all'; limit?: number; offset?: number }) =>
    v2Fetch<{ refunds: AdminRefund[] | null }>('admin/refunds', { query: params }),
  listReturns: (params?: { status?: AdminReturnFilter; limit?: number; offset?: number }) =>
    v2Fetch<{ returns: AdminReturn[] | null }>('admin/returns', { query: params }),
  resolveReturn: (id: string, body: { decision: 'refund' | 'close'; note: string }) =>
    v2Fetch<ActionConfirmation>(`admin/returns/${encodeURIComponent(id)}/resolve`, { method: 'POST', body }),
  /** providerChecked: the administrator made sure the provider had not already returned this money. */
  confirmRefund: (refundId: string, providerRef: string, providerChecked: boolean) =>
    v2Fetch<ActionConfirmation>(`admin/refunds/${encodeURIComponent(refundId)}/confirm`, {
      method: 'POST',
      body: { provider_ref: providerRef, provider_checked: providerChecked },
    }),
  listPayouts: (params?: {
    status?: string
    provider?: string
    q?: string
    limit?: number
    offset?: number
  }) => v2Fetch<ListAdminPayoutsOutputBody>('admin/payouts', { query: params }),
  listListings: (params?: {
    status?: string
    moderation_status?: string
    listing_type?: string
    q?: string
    limit?: number
    offset?: number
  }) => v2Fetch<ListAdminListingsOutputBody>('admin/listings', { query: params }),
}
