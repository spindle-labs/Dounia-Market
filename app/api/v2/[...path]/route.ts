import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import {
  buildClearSessionCookieOptions,
  buildUpstreamV2Url,
  problemResponse,
  SESSION_COOKIE_NAME,
  shouldClearCookieFromHeader,
  visitorHeaders,
} from '@/lib/v2/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const BLOCKED_AUTH_PATHS = new Set([
  'auth/login',
  'auth/register',
  'auth/register/verify',
  'auth/otp/send',
  'auth/otp/verify',
  'auth/logout',
  'auth/logout-all',
])

const FORWARDED_REQUEST_HEADERS = [
  'accept',
  'accept-language',
  'content-type',
  'idempotency-key',
  'x-request-id',
  'last-event-id',
] as const

const FORWARDED_RESPONSE_HEADERS = [
  'content-type',
  'x-request-id',
  'cache-control',
  'etag',
  'retry-after',
  // They keep a paper sent by a seller from acting as a page of this site.
  'content-security-policy',
  'x-content-type-options',
] as const

function validateSegments(segments: string[]): string | null {
  if (!Array.isArray(segments) || segments.length === 0) return null
  for (const segment of segments) {
    if (!segment || segment === '.' || segment === '..') return null
    if (segment.includes('\\') || segment.includes('\0')) return null
    const lower = segment.toLowerCase()
    if (lower.includes('%2e') || lower.includes('%2f') || lower.includes('%5c')) return null
    try {
      const decoded = decodeURIComponent(segment)
      if (!decoded || decoded === '.' || decoded === '..' || decoded.includes('/') || decoded.includes('\\')) {
        return null
      }
    } catch {
      return null
    }
  }
  return segments.map((s) => encodeURIComponent(s)).join('/')
}

async function handleProxy(
  req: Request,
  context: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  const { path } = await context.params
  const encodedPath = validateSegments(path)
  if (!encodedPath) {
    return problemResponse(400, 'Bad Request', 'Chemin API invalide.')
  }

  const normalizedPath = path.join('/').toLowerCase()
  if (BLOCKED_AUTH_PATHS.has(normalizedPath)) {
    return problemResponse(
      400,
      'Bad Request',
      'Utilisez les routes /api/auth/ pour la connexion.',
    )
  }
  if (normalizedPath === 'webhooks' || normalizedPath.startsWith('webhooks/')) {
    return problemResponse(403, 'Forbidden', 'Route réservée aux appels de serveur à serveur.')
  }

  const reqUrl = new URL(req.url)
  const upstreamUrl = buildUpstreamV2Url(encodedPath, reqUrl.search)
  const sessionToken = (await cookies()).get(SESSION_COOKIE_NAME)?.value

  const headers = new Headers(visitorHeaders(req))
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = req.headers.get(name)
    if (value) headers.set(name, value)
  }
  if (!headers.has('accept')) {
    headers.set(
      'accept',
      normalizedPath === 'events' ? 'text/event-stream' : 'application/json, application/problem+json',
    )
  }
  if (sessionToken) {
    headers.set('authorization', `Bearer ${sessionToken}`)
  }

  const method = req.method.toUpperCase()
  const hasBody =
    req.body !== null &&
    req.headers.get('content-length') !== '0' &&
    (method === 'POST' ||
      method === 'PUT' ||
      method === 'PATCH' ||
      (method === 'DELETE' && req.headers.get('content-type') !== null))

  const init: RequestInit & { duplex?: 'half' } = {
    method,
    headers,
    cache: 'no-store',
    signal: req.signal,
  }

  if (hasBody) {
    init.body = req.body
    init.duplex = 'half'
  }

  let upstream: Response
  try {
    upstream = await fetch(upstreamUrl, init)
  } catch (err) {
    if (req.signal.aborted) {
      return new Response(null, { status: 499 })
    }
    const detail = err instanceof Error && err.name === 'AbortError'
      ? 'Requête interrompue.'
      : 'Impossible de joindre le backend Go v2.'
    return problemResponse(502, 'Bad Gateway', detail)
  }

  const upstreamContentType = upstream.headers.get('content-type') || ''
  const isEventStream =
    normalizedPath === 'events' || upstreamContentType.toLowerCase().includes('text/event-stream')

  if (isEventStream && upstream.ok && upstream.body) {
    const sseHeaders = new Headers()
    sseHeaders.set('Content-Type', 'text/event-stream; charset=utf-8')
    sseHeaders.set('Cache-Control', 'no-cache, no-transform')
    sseHeaders.set('Connection', 'keep-alive')
    sseHeaders.set('X-Accel-Buffering', 'no')
    const reqId = upstream.headers.get('x-request-id')
    if (reqId) sseHeaders.set('X-Request-ID', reqId)
    return new Response(upstream.body, {
      status: upstream.status,
      headers: sseHeaders,
    })
  }

  const resHeaders = new Headers()
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name)
    if (value) resHeaders.set(name, value)
  }
  if (!resHeaders.has('cache-control')) {
    resHeaders.set('cache-control', 'no-store')
  }

  const shouldClearCookie = shouldClearCookieFromHeader(upstream.headers.get('set-cookie'))

  if (upstream.status === 204 || upstream.status === 304) {
    if (shouldClearCookie) {
      const response = new NextResponse(null, { status: upstream.status, headers: resHeaders })
      response.cookies.set(SESSION_COOKIE_NAME, '', buildClearSessionCookieOptions())
      return response
    }
    return new Response(null, { status: upstream.status, headers: resHeaders })
  }

  if (shouldClearCookie) {
    const response = new NextResponse(upstream.body, {
      status: upstream.status,
      headers: resHeaders,
    })
    response.cookies.set(SESSION_COOKIE_NAME, '', buildClearSessionCookieOptions())
    return response
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: resHeaders,
  })
}

export const GET = handleProxy
export const POST = handleProxy
export const PUT = handleProxy
export const PATCH = handleProxy
export const DELETE = handleProxy
