import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import {
  buildUpstreamV2Url,
  forwardUpstreamAuthError,
  problemResponse,
  SESSION_COOKIE_NAME,
  visitorHeaders,
} from '@/lib/v2/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return problemResponse(400, 'Bad Request', 'Corps JSON invalide.')
  }

  // Proving a contact of one's own account needs the session, signing in does not.
  const existingToken = (await cookies()).get(SESSION_COOKIE_NAME)?.value
  const requestId = req.headers.get('x-request-id')

  try {
    const res = await fetch(buildUpstreamV2Url('auth/otp/send'), {
      method: 'POST',
      headers: {
        ...visitorHeaders(req),
        'Content-Type': 'application/json',
        Accept: 'application/json, application/problem+json',
        ...(existingToken ? { Authorization: `Bearer ${existingToken}` } : {}),
        ...(requestId ? { 'X-Request-ID': requestId } : {}),
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    })

    if (!res.ok) {
      return forwardUpstreamAuthError(res)
    }

    const data = await res.json().catch(() => null)
    if (!data || typeof data !== 'object') {
      return problemResponse(502, 'Bad Gateway', 'Le service de codes a mal répondu. Réessayez.')
    }

    const response = NextResponse.json(data, {
      status: res.status,
      headers: { 'Cache-Control': 'no-store' },
    })
    const upstreamReqId = res.headers.get('x-request-id')
    if (upstreamReqId) response.headers.set('X-Request-ID', upstreamReqId)
    return response
  } catch {
    return problemResponse(502, 'Bad Gateway', 'Le service de codes ne répond pas. Réessayez dans un instant.')
  }
}
