import {describe, expect, it} from 'vitest'

import {
  buildContentSecurityPolicy,
  CSP_HEADER,
  securityHeaders,
  studioOrigins,
} from './security-headers'

/** Split a policy string into `directive value` chunks. */
const directives = (policy: string) => policy.split(';').map((part) => part.trim())

/** Return a single directive line, for example `script-src 'self' ...`. */
const directive = (policy: string, name: string) =>
  directives(policy).find((part) => part.startsWith(`${name} `)) ?? ''

const production = (options: Parameters<typeof buildContentSecurityPolicy>[0] = {}) =>
  buildContentSecurityPolicy({production: true, ...options})

describe('static security headers', () => {
  it('serves the policy in enforcing mode', () => {
    expect(CSP_HEADER).toBe('Content-Security-Policy')
  })

  it('stops MIME sniffing', () => {
    expect(securityHeaders).toContainEqual({key: 'X-Content-Type-Options', value: 'nosniff'})
  })

  it('limits referrer information to the origin on cross-origin requests', () => {
    expect(securityHeaders).toContainEqual({
      key: 'Referrer-Policy',
      value: 'strict-origin-when-cross-origin',
    })
  })

  it('denies powerful browser features the site never asks for', () => {
    const permissions = securityHeaders.find((header) => header.key === 'Permissions-Policy')

    expect(permissions?.value).toContain('camera=()')
    expect(permissions?.value).toContain('microphone=()')
    expect(permissions?.value).toContain('geolocation=()')
    expect(permissions?.value).toContain('browsing-topics=()')
  })
})

describe('content security policy defaults', () => {
  it('falls back to self for anything not named', () => {
    expect(production()).toContain("default-src 'self'")
  })

  it('blocks plugin content and base tag rewrites', () => {
    expect(production()).toContain("object-src 'none'")
    expect(production()).toContain("base-uri 'self'")
  })

  it('only lets forms post back to the site', () => {
    expect(production()).toContain("form-action 'self'")
  })

  it('keeps the Sanity Studio able to frame the site', () => {
    const frameAncestors = directive(production(), 'frame-ancestors')

    expect(frameAncestors).toContain("'self'")
    expect(frameAncestors).toContain('https://*.sanity.studio')
    expect(frameAncestors).not.toContain("'none'")
  })

  it('lets the browser reach the Sanity live events API', () => {
    expect(directive(production(), 'connect-src')).toContain('https://*.api.sanity.io')
  })

  it('lets images load from the Sanity CDN because sanity-image bypasses next/image', () => {
    expect(directive(production(), 'img-src')).toContain('https://cdn.sanity.io')
  })
})

describe('content security policy in production', () => {
  it('never allows eval', () => {
    expect(directive(production(), 'script-src')).not.toContain("'unsafe-eval'")
  })

  it('never allows a wildcard or bare https scheme for scripts', () => {
    const scriptSrc = directive(production(), 'script-src').replace('*.sanity', '')

    expect(scriptSrc).not.toMatch(/(^|\s)\*(\s|$)/)
    expect(scriptSrc).not.toMatch(/(^|\s)https:(\s|$)/)
  })

  it('allows the first-party bootstrap, Google Analytics and Speed Insights scripts', () => {
    const scriptSrc = directive(production(), 'script-src')

    expect(scriptSrc).toContain("'self'")
    expect(scriptSrc).toContain("'unsafe-inline'")
    expect(scriptSrc).toContain('https://www.googletagmanager.com')
    expect(scriptSrc).toContain('https://va.vercel-scripts.com')
  })

  it('upgrades insecure subresource requests', () => {
    expect(production()).toContain('upgrade-insecure-requests')
  })
})

describe('content security policy in development', () => {
  it('allows eval for Next.js source maps and hot reloading', () => {
    expect(directive(buildContentSecurityPolicy({production: false}), 'script-src')).toContain(
      "'unsafe-eval'",
    )
  })

  it('does not upgrade requests, which would break the local http server', () => {
    expect(buildContentSecurityPolicy({production: false})).not.toContain(
      'upgrade-insecure-requests',
    )
  })
})

describe('studio origins', () => {
  it('always trusts the hosted Sanity Studio domain', () => {
    expect(studioOrigins({})).toContain('https://*.sanity.studio')
  })

  it('adds the configured Studio origin', () => {
    expect(studioOrigins({NEXT_PUBLIC_SANITY_STUDIO_URL: 'https://studio.example.com'})).toContain(
      'https://studio.example.com',
    )
  })

  it('ignores an empty or malformed Studio URL', () => {
    expect(studioOrigins({NEXT_PUBLIC_SANITY_STUDIO_URL: ''})).toEqual(['https://*.sanity.studio'])
    expect(studioOrigins({NEXT_PUBLIC_SANITY_STUDIO_URL: 'not a url'})).toEqual([
      'https://*.sanity.studio',
    ])
  })

  it('refuses to trust a non-http origin', () => {
    expect(studioOrigins({NEXT_PUBLIC_SANITY_STUDIO_URL: 'javascript:alert(1)'})).toEqual([
      'https://*.sanity.studio',
    ])
  })

  it('keeps the local Studio origin in development', () => {
    const policy = buildContentSecurityPolicy({
      production: false,
      studioOrigins: studioOrigins({NEXT_PUBLIC_SANITY_STUDIO_URL: 'http://localhost:3333'}),
    })

    expect(directive(policy, 'frame-ancestors')).toContain('http://localhost:3333')
  })
})
