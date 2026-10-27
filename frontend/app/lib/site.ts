// Canonical origin of the production site. Absolute URLs in the sitemap, robots.txt
// and canonical tags are built from this, never from the request host.
//
// The root is written without a trailing slash everywhere: Next.js normalises the
// canonical of "/" to the bare origin, so a sitemap entry ending in "/" would be
// the one spelling that does not match the tag on the page.
export const SITE_URL = 'https://hydraulik-czestochowa-24.pl'
