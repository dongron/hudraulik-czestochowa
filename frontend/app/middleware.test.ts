import {describe, expect, it} from 'vitest'
import type {NextRequest} from 'next/server'

import {middleware} from '../middleware'

const request = (host: string, scheme: string | null, path = '/uslugi') =>
  ({
    headers: new Headers({
      host,
      ...(scheme ? {'cf-visitor': JSON.stringify({scheme})} : {}),
    }),
    nextUrl: {pathname: path, search: ''},
  }) as unknown as NextRequest

describe('edge redirect middleware', () => {
  it('sends plain HTTP to HTTPS with a permanent redirect', () => {
    const response = middleware(request('hydraulik-czestochowa-24.pl', 'http'))

    expect(response.status).toBe(301)
    expect(response.headers.get('location')).toBe('https://hydraulik-czestochowa-24.pl/uslugi')
  })

  it('lets HTTPS requests through and stamps HSTS on the response', () => {
    const response = middleware(request('hydraulik-czestochowa-24.pl', 'https'))

    expect(response.headers.get('location')).toBeNull()
    expect(response.headers.get('strict-transport-security')).toBe('max-age=15552000')
  })

  it('never redirects when the scheme cannot be determined', () => {
    const response = middleware(request('hydraulik-czestochowa-24.pl', null))

    expect(response.headers.get('location')).toBeNull()
  })
})
