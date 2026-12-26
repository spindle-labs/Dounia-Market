import { NextResponse } from 'next/server'
import {
  buildSessionCookieOptions,
  buildUpstreamV2Url,
  forwardUpstreamAuthError,
  isAuthResultPayload,
  problemResponse,
  sanitizeAuthResult,
  SESSION_COOKIE_NAME,
  visitorHeaders,
} from '@/lib/v2/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Checks a registration code. Somebody who already has an account is signed in: the token stays in the cookie. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return problemResponse(400, 'Bad Request', 'Corps JSON invalide.')
  }

  try {
    const res = await fetch(buildUpstreamV2Url('auth/register/verify'), {
      method: 'POST',
      headers: {
        ...visitorHeaders(req),
        'Content-Type': 'application/json',
        Accept: 'application/json, application/problem+json',
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    })
    if (!res.ok) return forwardUpstreamAuthError(res)

    const data = (await res.json().catch(() => null)) as { proof?: unknown; expires_at?: unknown; session?: unknown } | null
    if (isAuthResultPayload(data?.session)) {
      const response = NextResponse.json(
        { session: sanitizeAuthResult(data.session) },
        { headers: { 'Cache-Control': 'no-store' } },
      )
      response.cookies.set(SESSION_COOKIE_NAME, data.session.token, buildSessionCookieOptions(data.session.expires_at))
      return response
    }
    if (typeof data?.proof !== 'string' || !data.proof) {
      return problemResponse(502, 'Bad Gateway', "Le service d'inscription a mal répondu. Réessayez.")
    }
    return NextResponse.json(
      { proof: data.proof, expires_at: data.expires_at },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch {
    return problemResponse(502, 'Bad Gateway', 'Le service de connexion ne répond pas. Réessayez dans un instant.')
  }
}
