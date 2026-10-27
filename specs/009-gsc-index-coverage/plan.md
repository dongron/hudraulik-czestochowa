# 009 GSC index coverage: diagnosis and fix plan

Date: 2026-10-28
Property: `sc-domain:hydraulik-czestochowa-24.pl`
Status: P1, P2 code items and the code side of P0 are implemented and deployed.
Two zone-level items still need a Cloudflare token with DNS/Rulesets write access:
the `www` DNS record and the `X-Robots-Tag` rule for assets. See "Deployment
notes" at the end.

## 1. What Search Console actually reports

Page indexing (last update 2026-10-23), 23 known URLs, 11 indexed, 12 not indexed:

**Alternate page with proper canonical tag, 1 URL**
- `http://hydraulik-czestochowa-24.pl/` (crawled 2026-10-17)

**Crawled - currently not indexed, 1 URL**
- `https://hydraulik-czestochowa-24.pl/favicon.ico?favicon.0c1ytwegij81u.ico` (crawled 2026-08-03)

**Discovered - currently not indexed, 10 URLs (none ever crawled)**
- `https://hydraulik-czestochowa-24.pl/uslugi/czyszczenie-kanalizacji`
- `https://hydraulik-czestochowa-24.pl/uslugi/montaz-kabiny-prysznicowej`
- `https://hydraulik-czestochowa-24.pl/uslugi/montaz-podgrzewacza-wody`
- `https://hydraulik-czestochowa-24.pl/uslugi/montaz-pompy-glebinowej`
- `https://hydraulik-czestochowa-24.pl/uslugi/montaz-toalety`
- `https://hydraulik-czestochowa-24.pl/uslugi/naprawa-kabiny-prysznicowej`
- `https://hydraulik-czestochowa-24.pl/uslugi/naprawa-podgrzewacza-wody`
- `https://hydraulik-czestochowa-24.pl/uslugi/naprawa-przeciekajacej-rury`
- `https://hydraulik-czestochowa-24.pl/uslugi/naprawa-rur-wodociagowych`
- `https://hydraulik-czestochowa-24.pl/uslugi/remont-lazienki`

Sitemap: submitted 2026-10-13, last read 2026-10-24, 18 discovered pages, status Success.

## 2. Diagnosis

### Cause A: the site answers on plain HTTP, nothing redirects (confirmed)

`curl -I http://hydraulik-czestochowa-24.pl/` returns `200 OK`, not `301`. Same for
`http://hydraulik-czestochowa-24.pl/uslugi/naprawa-kranu`. There is no
`Strict-Transport-Security` header and `www.hydraulik-czestochowa-24.pl` has no DNS
record at all (NXDOMAIN).

Every page ships a canonical to `https://`, so Google crawled the HTTP homepage,
found a canonical to the HTTPS version and filed it as "alternate". Two service
pages (`montaz-kabiny-prysznicowej`, `czyszczenie-kanalizacji`) were crawled and
indexed as `http://` URLs, which is why those exact slugs also appear in
"Discovered - currently not indexed" on the HTTPS side: the two protocols are
competing for the same page.

This is the only issue with a clean, single-line fix and it also removes the
"alternate" bucket completely.

### Cause B: the 8 never-crawled pages have no crawl path and no unique value

Verified on the live HTML:

1. Link graph is a star, not a mesh. The homepage links all 17 service pages
   exactly once. A service page links to zero other service pages: the only
   outbound links are `/`, the `/#o-mnie`, `/#uslugi`, `/#opinie`, `/#kontakt`
   anchors and `tel:`. There is no `/uslugi` hub page (it returns 404), so the
   services section has no indexable parent listing the set with descriptive
   anchors.
2. The pages are near-identical. Main text is 238 words on `naprawa-kranu` and
   `montaz-kranu` with a byte-identical skeleton: price pill "od 120 zł", three
   `h2` sections, four FAQ items, same CTA block. Pairwise Jaccard on main text
   between those two pages is 0.34, which for two different services means most
   of the vocabulary is shared boilerplate.
3. The sitemap `lastmod` signal is unreliable. `app/sitemap.ts` sets the homepage
   entry to `new Date()`, so it changes on every request (observed
   `2026-10-27T17:52:45Z` for a request made at that second). Service entries
   share only two timestamps (2026-06-29 and 2026-10-02), so Google has no
   reason to trust `lastmod` and defers crawling.

Google indexed nine of the seventeen service pages (seven on `https`, two on
`http`), stopped and left the remaining eight as "discovered". That is the standard signature of a low-authority site whose pages
look interchangeable: crawl demand is spent on a sample and the remaining
near-duplicates wait.

Cause B is not fixable by a canonical tag. It needs internal links plus
differentiated content.

### Cause C: favicon URL crawled as a page (cosmetic)

Next.js emits `<link rel="icon" href="/favicon.ico?favicon.0c1ytwegij81u.ico">`.
The URL returns `200` with `content-type: image/vnd.microsoft.icon`, but Google
logged it in Page indexing. Harmless for rankings, cheap to silence.

## 3. Fix plan

### P0, infra, no deploy (today, ~10 min)

1. Cloudflare zone `hydraulik-czestochowa-24.pl`: enable **Always Use HTTPS**
   (SSL/TLS > Edge Certificates). Every `http://` request becomes a 301 to the
   same path on `https://`.
2. Turn on **HSTS** with `max-age` 6 months, include subdomains off. Only after
   step 1 is confirmed, because HSTS is sticky in browsers.
3. Add `www` DNS record (CNAME to the Worker route or A/AAAA to the same origin)
   plus a redirect rule `www` to apex, 301. Today `www` does not resolve, so any
   citation or Google Business Profile link using `www` is a dead end.
4. Verify: `curl -I http://hydraulik-czestochowa-24.pl/uslugi/naprawa-kranu`
   returns `301` with `location: https://...`, and `curl -I https://...` returns
   `200` plus `strict-transport-security`.

After this, the "alternate page" bucket empties by itself and the two `http://`
indexed pages consolidate onto their HTTPS URLs. No GSC action needed beyond
watching the report; the 301 does the work.

### P1, internal linking and a services hub (code, ~half day)

5. New route `frontend/app/uslugi/page.tsx`: a services index that lists all 17
   services grouped by `category` (`naprawy`, `montaze`, `czyszczenie`), each with
   a descriptive anchor plus the `cardDescription` blurb. Metadata: unique title,
   description, `alternates.canonical: '/uslugi'`, `Service`/`ItemList` JSON-LD.
   Add it to the sitemap with priority 0.9.
6. Header nav: point the existing `Usługi` item at `/uslugi` instead of
   `/#uslugi` (keep the homepage anchor as a secondary entry if needed).
7. Breadcrumbs on service pages: `Strona główna > Usługi > <nazwa>`, visible and
   as `BreadcrumbList` JSON-LD.
8. Related services block at the bottom of every service page: 2 from the same
   category plus 2 from another category, chosen by `displayOrder`, rendered as
   real `<a href>` with the service name as anchor text. This turns 17 leaves
   into a connected set and gives Google a second and third path into each page.

### P1, content differentiation (Sanity, the real unlock)

9. Rewrite the 8 never-crawled pages first, in this order:
   `remont-lazienki`, `naprawa-rur-wodociagowych`, `naprawa-przeciekajacej-rury`,
   `naprawa-podgrzewacza-wody`, `naprawa-kabiny-prysznicowej`,
   `montaz-podgrzewacza-wody`, `montaz-pompy-glebinowej`, `montaz-toalety`.
   Target 600 to 800 words of page-specific body: what breaks in practice, how it
   is diagnosed, what is included, what it costs and why, area covered, one
   concrete local example. Unique 5 to 6 FAQs per page instead of the shared four.
   Follow the editorial rules in the `hydraulik-sanity-content` skill: no
   "w ciągu godziny", no invented prices, Polish copy without em dashes.
10. Do not touch `seoTitle` patterns or prices for the 7 indexed pages until the
    new ones are indexed, so current rankings are not disturbed.

### P2, technical polish (code, ~1 hour)

11. `frontend/app/sitemap.ts`: replace `lastModified: new Date()` for the
    homepage with the home page document's `_updatedAt` from Sanity, the same way
    services already work. Keep service `lastModified` as `_updatedAt`.
12. Normalise the root URL. Next.js stamps the canonical of `/` as the bare
    origin (verified in the built HTML), so the sitemap root is written the same
    way: `SITE_URL` with no trailing slash, every other URL with an explicit
    path. Documented in `app/lib/site.ts` so nobody "fixes" it back to a slash.
13. `next.config.ts` headers: add `X-Robots-Tag: noindex` for `/favicon.ico` and
    `/_next/static/*` so asset URLs never enter Page indexing again.

### P2, off-site, what actually buys crawl budget

14. Google Business Profile website field: use the bare
    `https://hydraulik-czestochowa-24.pl/`, no UTM parameters (parameter URLs
    create extra alternates).
15. 3 to 5 Polish local citations with consistent NAP (panorama firm, pkt.pl,
    Facebook page, Google Maps, maybe a Częstochowa directory). Two genuine local
    backlinks (supplier, local portal) move this more than any code change.

## 4. Verification

- Infra: `curl -I` on HTTP returns 301, HTTPS returns 200 plus HSTS header.
  `www` resolves and 301s to apex.
- Rich results: BreadcrumbList and Service valid in the Rich Results test.
- GSC, after 2 to 3 weeks: "Alternate page" 1 to 0, `http://` URLs gone from the
  Indexed list, Indexed 11 to 17/18, "Discovered - currently not indexed" 10 to 0.
- Use URL Inspection > Request indexing on each rewritten page after publishing
  (roughly 10 per day limit), not before.
- New signal to watch: "Crawled - currently not indexed" should not grow. If a
  rewritten page lands there, the copy is still too thin.

## 5. Effort and order

| Step | Effort | Expected effect |
| --- | --- | --- |
| P0 HTTPS, HSTS, www | ~1 hour incl. deploy | clears the alternate bucket, fixes 2 http-indexed pages |
| P1 hub, nav, breadcrumbs, related links | ~half day | every page gets 3+ internal links |
| P1 content on 8 pages | 1 to 2 days of writing | removes the near-duplicate signal |
| P2 sitemap, headers, root URL | ~1 hour | clean lastmod and asset handling |
| P2 off-site | ongoing | crawl demand |

Nothing above was applied when this plan was written; section 6 records what
shipped and what is still blocked. The code steps touched
`frontend/app/uslugi/page.tsx` (new), `frontend/app/uslugi/[slug]/page.tsx`,
`frontend/app/components/SiteHeader.tsx`, `frontend/app/sitemap.ts` and
`frontend/next.config.ts`, plus Sanity `service` documents.

## 6. Deployment notes (what shipped, what is still open)

Shipped and verified in production on 2026-10-27:

- `middleware.ts` now 301s plain HTTP and `www` to `https://hydraulik-czestochowa-24.pl`
  and stamps `Strict-Transport-Security: max-age=15552000` on page responses.
  Verified: `curl -I http://hydraulik-czestochowa-24.pl/uslugi/naprawa-kranu`
  returns 301 with the HTTPS location, HTTPS returns 200 plus the HSTS header.
- `/uslugi` live, 17 service links, `ItemList` JSON-LD, canonical `/uslugi`.
- Service pages carry breadcrumbs and four related links; all 19 sitemap URLs
  return 200.
- Sitemap root `lastmod` is now the home document's `_updatedAt`
  (2026-10-13T15:26:14Z) instead of the request time; hub `lastmod` is the newest
  service (2026-10-02T13:29:25Z).

Still open, both need a Cloudflare token with more than Zone:Read (the OAuth
token in use has Zone:Read only, so settings, DNS and ruleset endpoints answer
`Authentication error`):

1. `www.hydraulik-czestochowa-24.pl` has no DNS record. The middleware already
   redirects `www` to the apex, but the record has to exist first. Add a proxied
   `www` CNAME to `hydraulik-czestochowa-24.pl`.
2. `next.config.ts` `headers()` is not applied by OpenNext for asset paths: the
   `X-Robots-Tag: noindex` on `/favicon.ico` and `/_next/static/*` works under
   `next start` but not on the Worker, so the rule has to live at the zone
   (Rules > Transform Rules > Modify Response Header) or the config entry can be
   dropped.

Also: zone level "Always Use HTTPS" and HSTS are now redundant with the
middleware. If they are switched on later, remove the middleware HSTS header or
the response will carry it twice.

