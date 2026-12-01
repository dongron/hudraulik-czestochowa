# Todo: Security Response Headers (spec 011)

Plan: [plan.md](plan.md) · Spec: [spec.md](spec.md)

## Before starting

- [x] Plan reviewed and approved
- [x] D1 answered: report-only audit first, then enforced static policy
- [x] D2 answered: `frame-ancestors` only, no `X-Frame-Options`
- [x] D3 answered: remove `server` and `x-opennext` at the Cloudflare zone
- [x] Studio host handled: `https://*.sanity.studio` wildcard plus `NEXT_PUBLIC_SANITY_STUDIO_URL`
- [ ] Production hosting confirmed (Cloudflare only, or Vercel also live)

## Phase 1: Decisions

- [x] **T1** Record decisions and external facts (XS, no code)
  - [x] D1, D2, D3 written into the plan
  - [x] Studio host handled by wildcard plus configured origin
  - [ ] Hosting target confirmed: `frontend/vercel.json` still present, every deployed check so far is Cloudflare

> **CHECKPOINT 1** — Decisions locked

## Phase 2: Header Foundation

- [x] **T2** `frontend/app/lib/security-headers.ts` + tests (S)
  - [x] Static header list exported (`nosniff`, referrer, permissions)
  - [x] `buildContentSecurityPolicy()` with `frame-ancestors`, `object-src 'none'`, `base-uri`, `form-action`
  - [x] `connect-src` includes `https://*.api.sanity.io` for `SanityLive`
  - [x] `'unsafe-eval'` only outside production
  - [x] Tests written first and passing (131 tests green)
- [x] **T3** Wire into `frontend/next.config.ts` + tests (S)
  - [x] Catch-all `/:path*` header rule
  - [x] `poweredByHeader: false`
  - [x] Existing `X-Robots-Tag` noindex rules unchanged and still asserted
  - [x] Local `curl -sSI` shows headers, no `x-powered-by`

> **CHECKPOINT 2** — Local headers correct, all gates green

## Phase 3: CSP Rollout

- [x] **T4** Production-build audit (report-only, then enforced) (S)
  - [x] Routes checked: `/`, `/uslugi`, `/uslugi/remont-lazienki`, `/robots.txt`, `/sitemap.xml`, `/favicon.ico`
  - [x] No CSP violations in either mode, allowlist needed no corrections
  - [x] GA4 `gtag.js` loads under the policy
  - [x] Sanity Live origin allowed by `connect-src`
- [x] **T5** Flip to enforcing + local functional verification (S)
  - [x] Enforced `Content-Security-Policy` served, report-only gone
  - [x] No CSP console errors on audited routes
  - [x] Static caching unchanged (`s-maxage=31536000`)
  - [ ] Post-deploy: GA4 events, Speed Insights, contact form submit, Presentation Tool iframe
  - [ ] Post-deploy: `x-powered-by` absent on the production domain

> **CHECKPOINT 3** — CSP enforced locally; production checks move to T7

## Phase 4: Edge Cleanup and Release

- [ ] **T6** Cloudflare Transform Rule runbook + apply (XS, manual)
  - Runbook: zone `hydraulik-czestochowa-24.pl`, Rules, Transform Rules, Modify Response Header, Add rule "Strip stack headers", When: all incoming requests, Remove: `server`, `x-opennext`.
  - [ ] Rule removes `server` and `x-opennext`
  - [ ] Security headers and HSTS untouched
- [ ] **T7** Production verification and close-out (XS)
  - [ ] Deploy the frontend after review
  - [ ] Full `curl -sSI` matrix recorded
  - [ ] `robots.txt`, `sitemap.xml`, noindex asset rules still correct
  - [ ] Contact form submit and Presentation Tool iframe re-checked on production
  - [ ] Spec success criteria ticked or exceptions documented
  - [x] `pnpm --filter frontend lint`, `type-check`, `test`, `build` pass locally

> **CHECKPOINT 4** — All criteria met, ready for `/code-review`
