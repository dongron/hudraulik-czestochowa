# 009 remaining work

Status of `plan.md` checked against the live site on 2026-10-28. P1 and the code
side of P0/P2 are shipped. Four things are unfinished: two blocked on Cloudflare
permissions, one is the content rewrite, one is off-site work.

Commits: `c757ceb` (P1 hub and linking), `7537d16` (P2 sitemap and asset headers),
`2118f62` (P0 redirects and HSTS). Deployed version `ea1f9698`.

## Done, verified in production

| Plan item | State | Evidence |
| --- | --- | --- |
| 4. Verify redirects | done | `http://.../uslugi/naprawa-kranu` returns 301 to the https URL, `http://.../` returns 301 |
| 2. HSTS | done in code | `strict-transport-security: max-age=15552000` on HTTPS responses |
| 5. Services hub | done | `/uslugi` returns 200, 17 service links, `ItemList` JSON-LD, canonical `/uslugi` |
| 6. Header nav | done | homepage HTML contains `href="/uslugi"` |
| 7. Breadcrumbs | done | service pages render `Ścieżka nawigacji` plus `BreadcrumbList` |
| 8. Related services | done | 4 `related-services` cards on every service page, 2 same category first |
| 11. Sitemap lastmod | done | root `2026-10-13T15:26:14Z`, hub `2026-10-02T13:29:25Z`, no request-time dates |
| 12. Root URL form | done | sitemap root and canonical both bare origin |
| 10. Leave indexed pages alone | respected | no `seoTitle`, price or body changes on the 7 indexed services |

## Not done, needs a Cloudflare token with more than Zone:Read

The wrangler OAuth token for dominikgronkiewicz@gmail.com has Workers write and
Zone:Read only. `GET /zones/{id}/settings/*`, `/dns_records` and `/rulesets`
answer `Authentication error`, so these three cannot be finished from this
machine. Zone id `4ddc2198f00cbc365e4981a6e5e36a74`.

Either create a scoped API token (Zone Settings:Edit, DNS:Edit, Zone
Rulesets:Edit for this zone only) and hand it over, or click them in the
dashboard.

### 1. www DNS record (plan item 3)

`dig +short www.hydraulik-czestochowa-24.pl` is empty. Add a proxied CNAME
`www` -> `hydraulik-czestochowa-24.pl` in DNS > Records. The middleware already
redirects `www` to the apex with a 301, so no other change is needed. Verify with
`curl -I https://www.hydraulik-czestochowa-24.pl/`, expect 301 to the apex.

### 2. `X-Robots-Tag: noindex` on assets (plan item 13)

`next.config.ts` carries the rule for `/favicon.ico` and `/_next/static/*` and it
works under `next start`, but OpenNext serves those paths from the Workers assets
binding, so the header never reaches production. Confirmed: the live favicon has
no `X-Robots-Tag`.

Add a zone rule, Rules > Transform Rules > Modify Response Header:
- when `starts_with(http.request.uri.path, "/_next/static/")` or
  `http.request.uri.path eq "/favicon.ico"`
- set static header `X-Robots-Tag: noindex`

Then re-check with
`curl -sS -o /dev/null -D - 'https://hydraulik-czestochowa-24.pl/favicon.ico' | grep -i x-robots`.
The config entry can stay as documentation or be removed once the zone rule is
in place, but it must not be relied on.

### 3. Optional zone switches

- Always Use HTTPS: redundant now that the middleware 301s, but it saves a Worker
  invocation per HTTP hit. Safe to enable.
- HSTS at zone level: if enabled, remove the `Strict-Transport-Security` header
  from `frontend/middleware.ts`, otherwise responses carry it twice.
- `hudraulik-czestochowa.dominikgronkiewicz.workers.dev` answers 200 and every
  page there canonicalises to the apex. Harmless today; if it ever appears in
  Search Console, add a redirect to the apex or a `Disallow` on that host.

## Not done, content (plan items 9 and the ranking unlock)

The eight never-crawled service pages are byte-for-byte the old template: 291 to
332 words in `<main>`, exactly 4 FAQs each, same three `h2` sections. Order:

1. `remont-lazienki` (332 words)
2. `naprawa-rur-wodociagowych` (325)
3. `naprawa-przeciekajacej-rury` (323)
4. `naprawa-kabiny-prysznicowej` (319)
5. `montaz-pompy-glebinowej` (319)
6. `naprawa-podgrzewacza-wody` (307)
7. `montaz-podgrzewacza-wody` (300)
8. `montaz-toalety` (291)

Target per page: 600 to 800 words of page-specific `body` plus 5 to 6 unique
FAQs. Write through the Sanity API with the `hydraulik-sanity-content` skill
(curl, batched mutate, published `_id`, no rebuild needed). Editorial rules: no
"w ciągu godziny", no invented prices, Polish, no em dashes.

After publishing, use URL Inspection > Request indexing in Search Console for
each rewritten URL, roughly 10 per day. Do this only once the copy is live.

## Not done, off-site (plan items 14 and 15)

- Google Business Profile website field: use `https://hydraulik-czestochowa-24.pl/`
  with no UTM parameters. The CMS `settings.websiteUrl` already holds exactly that
  value, so only the Business Profile needs checking.
- 3 to 5 Polish citations with identical NAP (panorama firm, pkt.pl, Facebook,
  Google Maps). Two real local backlinks.

## Follow-up check, 2 to 3 weeks after the content rewrite

Search Console > Indexing > Pages, expect:
- "Alternate page with proper canonical tag": 1 -> 0 (the `http://` root is now a
  301, so this should clear without any action)
- `http://` URLs gone from the Indexed list
- Indexed: 11 -> 17 or 18
- "Discovered - currently not indexed": 10 -> 0
- "Crawled - currently not indexed" must not grow; if a rewritten page lands
  there, the copy is still too thin

## Housekeeping

- `frontend/.next/cache.stale-2026-10-28` (1.1 MB) is a build cache I moved aside
  after it fed June-era Sanity `lastmod` values into a local build. It is git
  ignored and nothing depends on it. Deleting it needs Dominik's explicit
  approval, per the no-delete rule.

## Verification commands

```bash
curl -I http://hydraulik-czestochowa-24.pl/uslugi/naprawa-kranu        # 301 -> https
curl -I https://hydraulik-czestochowa-24.pl/                          # 200 + HSTS
curl -I https://www.hydraulik-czestochowa-24.pl/                      # 301 -> apex (needs DNS)
curl -s https://hydraulik-czestochowa-24.pl/sitemap.xml | head -20    # 19 urls, real lastmod
curl -s -o /dev/null -D - https://hydraulik-czestochowa-24.pl/favicon.ico | grep -i x-robots
```
