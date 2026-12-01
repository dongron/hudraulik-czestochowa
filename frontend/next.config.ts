import type {NextConfig} from 'next'

import {contentSecurityPolicyHeader, securityHeaders} from './app/lib/security-headers'

const nextConfig: NextConfig = {
  // Stops responses from advertising the framework.
  poweredByHeader: false,
  env: {
    // Matches the behavior of `sanity dev` which sets styled-components to use the fastest way of inserting CSS rules in both dev and production. It's default behavior is to disable it in dev mode.
    SC_DISABLE_SPEEDY: 'false',
  },
  images: {
    remotePatterns: [new URL('https://cdn.sanity.io/**')],
  },
  async redirects() {
    return [
      // The "home" page document is rendered at the site root, so /home would duplicate it.
      {source: '/home', destination: '/', permanent: true},
    ]
  },
  async headers() {
    // The favicon is served from a metadata route with a version hash, so Google
    // crawled /favicon.ico?favicon.<hash>.ico and reported it under Page indexing
    // as "crawled - currently not indexed". Assets are not pages: mark them noindex.
    const noindex = [{key: 'X-Robots-Tag', value: 'noindex'}]

    return [
      // Baseline security headers on every response. Next merges these with the
      // more specific rules below, so the noindex headers still apply.
      {
        source: '/:path*',
        headers: [...securityHeaders, contentSecurityPolicyHeader()],
      },
      {source: '/favicon.ico', headers: noindex},
      {source: '/_next/static/:path*', headers: noindex},
    ]
  },
}

export default nextConfig
