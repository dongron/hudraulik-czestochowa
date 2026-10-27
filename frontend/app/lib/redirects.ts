import {SITE_URL} from '@/app/lib/site'

const APEX_HOST = new URL(SITE_URL).host

export type RequestScheme = 'http' | 'https' | null

/**
 * Scheme the visitor actually used. Cloudflare reports it in `cf-visitor`; the
 * generic equivalent is `x-forwarded-proto`. When neither header says anything
 * useful the answer is null and callers must not redirect, otherwise a wrong guess
 * turns into a redirect loop.
 */
export function requestScheme(headers: Headers): RequestScheme {
  const visitor = headers.get('cf-visitor')

  if (visitor) {
    try {
      const scheme = (JSON.parse(visitor) as {scheme?: string}).scheme
      if (scheme === 'http' || scheme === 'https') return scheme
    } catch {
      // Malformed header: fall through to x-forwarded-proto.
    }
  }

  const forwarded = headers.get('x-forwarded-proto')

  return forwarded === 'http' || forwarded === 'https' ? forwarded : null
}

/**
 * Absolute URL a request has to be redirected to, or null when it already sits on
 * the canonical origin. Plain HTTP and the www host both collapse onto the apex
 * domain, so Google only ever sees one host name and one protocol.
 */
export function httpsRedirectTarget(input: {
  host: string | null
  scheme: RequestScheme
  path: string
}): string | null {
  const host = (input.host ?? '').toLowerCase()
  const isWww = host === `www.${APEX_HOST}`

  if (input.scheme !== 'http' && !isWww) return null

  const path = input.path.startsWith('/') ? input.path : `/${input.path}`

  return `https://${APEX_HOST}${path}`
}
