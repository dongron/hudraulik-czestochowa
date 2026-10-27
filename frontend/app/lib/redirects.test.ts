import {describe, expect, it} from 'vitest'

import {httpsRedirectTarget, requestScheme} from '@/app/lib/redirects'

const headersWith = (init: Record<string, string>) => new Headers(init)

describe('requestScheme', () => {
  it('reads the scheme Cloudflare reports in cf-visitor', () => {
    expect(requestScheme(headersWith({'cf-visitor': '{"scheme":"http"}'}))).toBe('http')
    expect(requestScheme(headersWith({'cf-visitor': '{"scheme":"https"}'}))).toBe('https')
  })

  it('falls back to x-forwarded-proto', () => {
    expect(requestScheme(headersWith({'x-forwarded-proto': 'http'}))).toBe('http')
  })

  it('returns null when nothing reliable says which scheme was used', () => {
    expect(requestScheme(headersWith({}))).toBeNull()
    expect(requestScheme(headersWith({'cf-visitor': 'not json'}))).toBeNull()
    expect(requestScheme(headersWith({'cf-visitor': '{"scheme":"ftp"}'}))).toBeNull()
  })
})

describe('httpsRedirectTarget', () => {
  it('redirects plain HTTP to the same path on HTTPS', () => {
    expect(
      httpsRedirectTarget({
        host: 'hydraulik-czestochowa-24.pl',
        scheme: 'http',
        path: '/uslugi/naprawa-kranu?utm_source=gbp',
      }),
    ).toBe('https://hydraulik-czestochowa-24.pl/uslugi/naprawa-kranu?utm_source=gbp')
  })

  it('leaves HTTPS on the apex domain alone', () => {
    expect(
      httpsRedirectTarget({
        host: 'hydraulik-czestochowa-24.pl',
        scheme: 'https',
        path: '/uslugi',
      }),
    ).toBeNull()
  })

  it('collapses www onto the apex domain', () => {
    expect(
      httpsRedirectTarget({
        host: 'www.hydraulik-czestochowa-24.pl',
        scheme: 'https',
        path: '/',
      }),
    ).toBe('https://hydraulik-czestochowa-24.pl/')
  })

  it('collapses www over HTTP in one hop', () => {
    expect(
      httpsRedirectTarget({
        host: 'www.hydraulik-czestochowa-24.pl',
        scheme: 'http',
        path: '/cennik',
      }),
    ).toBe('https://hydraulik-czestochowa-24.pl/cennik')
  })

  it('does not touch other host names such as the workers.dev preview', () => {
    expect(
      httpsRedirectTarget({
        host: 'hudraulik-czestochowa.dominik.workers.dev',
        scheme: 'https',
        path: '/uslugi',
      }),
    ).toBeNull()
  })

  it('does nothing when the scheme is unknown, so it can never loop', () => {
    expect(
      httpsRedirectTarget({
        host: 'hydraulik-czestochowa-24.pl',
        scheme: null,
        path: '/uslugi',
      }),
    ).toBeNull()
  })

  it('adds the leading slash to a bare path', () => {
    expect(
      httpsRedirectTarget({host: 'hydraulik-czestochowa-24.pl', scheme: 'http', path: ''}),
    ).toBe('https://hydraulik-czestochowa-24.pl/')
  })
})
