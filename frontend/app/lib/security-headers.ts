/**
 * Security response headers for the public frontend.
 *
 * Values live here so `next.config.ts` and the tests share one source of truth.
 * HSTS stays in `middleware.ts`, where it already was and where it applies to
 * every page response regardless of how the zone is configured.
 */

/** Hosted Sanity Studio wildcard. Presentation Tool frames the site, so it must stay allowed. */
const STUDIO_WILDCARD = 'https://*.sanity.studio'

/**
 * Enforced. The policy was audited in report-only against `/`, `/uslugi` and a
 * service page with no blocked requests, and the allowlist covers every origin
 * the code actually loads. Set this to `Content-Security-Policy-Report-Only`
 * to roll back to observation without deleting the policy.
 */
export const CSP_HEADER = 'Content-Security-Policy'

/** Headers that never depend on the request or the environment. */
export const securityHeaders = [
  {key: 'X-Content-Type-Options', value: 'nosniff'},
  {key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin'},
  {
    key: 'Permissions-Policy',
    value:
      'camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=(), browsing-topics=()',
  },
] as const

export type StudioEnv = Record<string, string | undefined>

/**
 * Origins allowed to frame the site. The hosted Studio wildcard always is, plus
 * whatever `NEXT_PUBLIC_SANITY_STUDIO_URL` points at (localhost during development,
 * a custom Studio domain if one is ever configured).
 */
export function studioOrigins(env: StudioEnv = process.env): string[] {
  const origins = new Set([STUDIO_WILDCARD])
  const configured = env.NEXT_PUBLIC_SANITY_STUDIO_URL?.trim()

  if (configured) {
    try {
      const {origin, protocol} = new URL(configured)
      if (protocol === 'http:' || protocol === 'https:') origins.add(origin)
    } catch {
      // Malformed values are ignored rather than trusted.
    }
  }

  return [...origins]
}

export type CspOptions = {
  /** Production drops `unsafe-eval` and upgrades insecure subresources. */
  production?: boolean
  /** Origins allowed in `frame-ancestors`. Defaults to the Studio origins. */
  studioOrigins?: string[]
}

/**
 * Build the CSP string.
 *
 * `unsafe-inline` for scripts is required by the Next.js bootstrap scripts; a
 * nonce would force per-request HTML and give up the current CDN caching, which
 * this site does not need to trade away for a statically authored marketing site.
 */
export function buildContentSecurityPolicy(options: CspOptions = {}): string {
  const production = options.production ?? process.env.NODE_ENV === 'production'
  const frameAncestors = ["'self'", ...(options.studioOrigins ?? studioOrigins())]

  const directives = [
    "default-src 'self'",
    [
      'script-src',
      "'self'",
      "'unsafe-inline'",
      // Next.js dev serves source maps and HMR through eval.
      production ? null : "'unsafe-eval'",
      'https://www.googletagmanager.com',
      'https://va.vercel-scripts.com',
    ],
    ['style-src', "'self'", "'unsafe-inline'"],
    [
      'img-src',
      "'self'",
      'data:',
      // sanity-image emits direct CDN URLs instead of routing through next/image.
      'https://cdn.sanity.io',
      'https://www.googletagmanager.com',
      'https://www.google-analytics.com',
      'https://*.google-analytics.com',
    ],
    ['font-src', "'self'", 'data:'],
    [
      'connect-src',
      "'self'",
      // SanityLive opens an EventSource to the project API host for live updates.
      'https://*.api.sanity.io',
      'https://www.google-analytics.com',
      'https://*.analytics.google.com',
      'https://*.google-analytics.com',
      'https://www.googletagmanager.com',
      'https://vitals.vercel-insights.com',
      'https://va.vercel-scripts.com',
    ],
    ['frame-src', "'self'"],
    ['frame-ancestors', ...frameAncestors],
    ['form-action', "'self'"],
    ['base-uri', "'self'"],
    ['object-src', "'none'"],
    production ? 'upgrade-insecure-requests' : null,
  ]
    .map((directive) =>
      Array.isArray(directive) ? directive.filter(Boolean).join(' ') : directive,
    )
    .filter(Boolean)

  return directives.join('; ')
}

/** The CSP entry for the catch-all header rule. */
export function contentSecurityPolicyHeader(env: StudioEnv = process.env) {
  return {
    key: CSP_HEADER,
    value: buildContentSecurityPolicy({studioOrigins: studioOrigins(env)}),
  }
}
