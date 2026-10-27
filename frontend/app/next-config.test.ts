import {describe, expect, it} from 'vitest'

import nextConfig from '../next.config'

const headersFor = async (source: string) => {
  const rules = (await nextConfig.headers?.()) ?? []

  return rules.find((rule) => rule.source === source)?.headers ?? []
}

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
