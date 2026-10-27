import {NextResponse, type NextRequest} from 'next/server'

import {httpsRedirectTarget, requestScheme} from '@/app/lib/redirects'

// 180 days. Long enough for Google to keep using https, short enough to undo
// without locking visitors out of a broken certificate for a year.
const HSTS = 'max-age=15552000'

/**
 * The Worker answers on plain HTTP as well as HTTPS and would also answer on www
 * if a DNS record existed. Both are duplicate versions of every page, which is how
 * the Search Console "alternate page with proper canonical tag" bucket filled up.
 * Collapse them here, at the edge, with a permanent redirect.
 */
export function middleware(request: NextRequest) {
  const target = httpsRedirectTarget({
    host: request.headers.get('host'),
    scheme: requestScheme(request.headers),
    path: `${request.nextUrl.pathname}${request.nextUrl.search}`,
  })

  if (target) return NextResponse.redirect(target, 301)

  const response = NextResponse.next()
  // Zone level HSTS needs a dashboard toggle; setting it here means every page
  // response carries the header regardless of how the zone is configured.
  response.headers.set('Strict-Transport-Security', HSTS)

  return response
}

export const config = {
  // Assets do not need the header, and keeping them out avoids paying for
  // middleware on every hashed chunk request.
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
