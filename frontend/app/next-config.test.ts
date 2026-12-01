import {describe, expect, it} from 'vitest'

import nextConfig from '../next.config'

const headersFor = async (source: string) => {
  const rules = (await nextConfig.headers?.()) ?? []

  return rules.find((rule) => rule.source === source)?.headers ?? []
}

describe('security headers', () => {
  it('removes the framework fingerprint header', () => {
    expect(nextConfig.poweredByHeader).toBe(false)
  })

  it('applies the static security headers to every route', async () => {
    const headers = await headersFor('/:path*')

    expect(headers).toContainEqual({key: 'X-Content-Type-Options', value: 'nosniff'})
    expect(headers).toContainEqual({
      key: 'Referrer-Policy',
      value: 'strict-origin-when-cross-origin',
    })
  })

  it('restricts powerful browser features', async () => {
    const headers = await headersFor('/:path*')
    const permissions = headers.find((header) => header.key === 'Permissions-Policy')

    expect(permissions?.value).toContain('camera=()')
    expect(permissions?.value).toContain('microphone=()')
    expect(permissions?.value).toContain('geolocation=()')
  })

  it('applies a content security policy to every route', async () => {
    const headers = await headersFor('/:path*')
    const csp = headers.find((header) => header.key.startsWith('Content-Security-Policy'))

    expect(csp?.key).toBe('Content-Security-Policy')
    expect(csp?.value).toContain("default-src 'self'")
    expect(csp?.value).toContain("object-src 'none'")
    expect(csp?.value).toContain("base-uri 'self'")
    expect(csp?.value).toContain('https://*.sanity.studio')
    expect(csp?.value).toContain('https://*.api.sanity.io')
  })
})

describe('asset headers', () => {
  it('marks the versioned favicon route as noindex', async () => {
    expect(await headersFor('/favicon.ico')).toContainEqual({
      key: 'X-Robots-Tag',
      value: 'noindex',
    })
  })

  it('marks Next static chunks as noindex', async () => {
    expect(await headersFor('/_next/static/:path*')).toContainEqual({
      key: 'X-Robots-Tag',
      value: 'noindex',
    })
  })
})
