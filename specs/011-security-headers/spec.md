# Spec: Security Response Headers

## Assumptions I'm Making

1. The target is the public Next.js frontend in `frontend/`, served on the apex domain `https://hydraulik-czestochowa-24.pl` by Cloudflare Workers through OpenNext.
2. `X-Powered-By` can be removed in the repo with `poweredByHeader: false`. The `server: cloudflare` header is injected by Cloudflare and can only be removed or rewritten at the Cloudflare zone level (Transform Rule in the dashboard), not by Next.js code.
3. The Sanity Studio Presentation Tool iframes the live site, so frame protection cannot be a blanket `DENY`. `frame-ancestors` must keep the Studio origin allowed or visual editing breaks.
4. Production HTML is currently fully static and CDN cached (`cache-control: s-maxage=31536000`, `x-nextjs-prerender: 1`). A nonce-based CSP requires per-request HTML, which would trade that caching away, so the CSP mode is a decision to approve, not a detail to assume.
5. External runtime origins in use today are: `https://www.googletagmanager.com` and Google Analytics collection endpoints (only when `NEXT_PUBLIC_GA_ID` is set), and `https://va.vercel-scripts.com` / Vercel vitals endpoint (Vercel Speed Insights). Sanity images are served through `next/image` and Sanity content is fetched server-side, so browsers do not need a direct Sanity API origin.
6. Google Fonts are self-hosted by `next/font`, so no `fonts.gstatic.com` allowance is needed.
7. The site renders Sanity-managed rich text and one user-submitted form path via server actions. There is no user-generated HTML rendered to other visitors today, so CSP is defence in depth rather than an active exploit fix.

## Current Production State (verified)

`curl -I https://hydraulik-czestochowa-24.pl/` on 2026-12-01 returned:

```text
strict-transport-security: max-age=15552000
x-powered-by: Next.js
x-opennext: 1
server: cloudflare
cache-control: s-maxage=31536000
```

Missing today: `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and any frame protection.

## Objective

Harden every public response with a standard security header set, remove or obscure framework fingerprinting headers, and do it without breaking Sanity Presentation Tool, Google Analytics, Vercel Speed Insights or the existing static CDN caching.

Primary users are site visitors and search crawlers. The business goal is to close the security audit finding and reduce the blast radius of any future XSS or data-injection bug on a lead-generation site that handles phone and form leads.

Acceptance criteria:

- Every HTML response carries `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` and frame protection (`frame-ancestors`, optionally `X-Frame-Options`).
- `X-Powered-By` is no longer present in production responses.
- `server` and, if approved, `x-opennext` are removed or obscured at the edge.
- Sanity Presentation Tool still loads the site in its iframe, so visual editing keeps working.
- Google Analytics, Vercel Speed Insights and the contact form still work with the CSP enforced.
- No page loses its static rendering or CDN cache behaviour unless the CSP decision explicitly accepts that cost.

## Decisions To Approve

These are the only choices that change the shape of the implementation. Everything else is mechanical.

### D1. CSP mode

| Option | What it means | Cost | Strength |
|---|---|---|---|
| A. Nonce + `strict-dynamic` in middleware | Per-request nonce on Next.js inline bootstrap scripts, strict `script-src` | HTML becomes dynamic, `s-maxage` caching for documents is lost, TTFB and cost rise | Strongest, blocks injected inline scripts |
| B. Static CSP with `script-src 'self' 'unsafe-inline'` plus host allowlist | Headers set in `next.config.ts`, HTML stays static and cached | `'unsafe-inline'` still permits injected inline scripts, so XSS mitigation is partial | Medium, still blocks third-party script loads and `object-src`, `base-uri` attacks |
| C. Start with `Content-Security-Policy-Report-Only`, then pick A or B | Ship the full policy in report-only, collect violations for a short window, then enforce | Two-step rollout, no protection until enforced | Safest rollout path for either A or B |

Recommendation: **C first, then B** for this site. The site is static, content is authored in Sanity by a trusted editor, and giving up CDN caching on a local-services landing page hurts the main commercial goal (leads) more than `'unsafe-inline'` helps. Option A stays documented as a follow-up if the site later renders user-supplied content.

### D2. Frame protection

Use CSP `frame-ancestors` as the primary control and keep `X-Frame-Options` out unless it is harmless:

- `frame-ancestors 'self' https://*.sanity.studio` plus the deployed Studio host if it is custom (to confirm: `SANITY_STUDIO_STUDIO_HOST` / app deployment).
- `X-Frame-Options: SAMEORIGIN` is compatible with the above only if the Studio is same-origin, which it is not. So either omit `X-Frame-Options` entirely and rely on `frame-ancestors`, or accept that it breaks the Presentation Tool.

Recommendation: `frame-ancestors` only, no `X-Frame-Options`. Modern browsers honour `frame-ancestors`, and `X-Frame-Options` cannot express "allow Sanity Studio" without the dead `ALLOW-FROM` directive.

### D3. Edge header cleanup scope

`server: cloudflare` requires a Cloudflare Transform Rule. The same rule can also drop `x-opennext: 1`, which reveals the deployment stack.

Recommendation: remove `server` and `x-opennext`. Both are outside the repo, so this is a documented manual step plus a verification step, not a code change.

## Tech Stack

- Frontend: Next.js 16.2.3 App Router, React 19.2.5, TypeScript 5.9.3
- Hosting: Cloudflare Workers via OpenNext (`frontend/wrangler.jsonc`, `frontend/open-next.config.ts`)
- CMS: Sanity 5.23.0 with `next-sanity` 12.2.2, Studio in `studio/`
- Tests: Vitest 4.1.9 with existing config tests in `frontend/app/*.test.ts`
- Package manager: pnpm 10.33.2 at the repo root

## Commands

Run from the repository root unless noted otherwise.

```bash
pnpm --filter frontend lint
pnpm --filter frontend type-check
pnpm --filter frontend test
pnpm --filter frontend build
pnpm --filter frontend dev
```

Production verification after deploy:

```bash
curl -sSI https://hydraulik-czestochowa-24.pl/ | grep -iE 'content-security-policy|x-content-type-options|referrer-policy|permissions-policy|frame-ancestors|x-frame-options|x-powered-by|^server:|x-opennext'
```

## Project Structure

```text
frontend/
├── next.config.ts                        → headers() rules and poweredByHeader
├── middleware.ts                         → existing HTTPS redirect and HSTS
├── app/
│   ├── next-config.test.ts               → existing header assertions to extend
│   ├── middleware.test.ts                → existing middleware assertions to extend
│   └── lib/security-headers.ts           → optional single source of header values
├── app/layout.tsx                        → GA4, Speed Insights, Sanity Live, VisualEditing
├── app/components/GoogleAnalytics.tsx    → googletagmanager.com script
└── app/components/SanityImage.tsx        → cdn.sanity.io image base URL

studio/
└── sanity.config.ts                      → Presentation Tool preview origin (frame-ancestors input)

specs/011-security-headers/
└── spec.md                               → This specification
```

## Proposed Header Policy

Values below assume D1 option C then B, D2 frame-ancestors only, D3 remove `server` and `x-opennext`. The policy shipped enforced after a clean report-only audit on 2026-12-01; the header name lives in one constant for rollback.

```text
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://va.vercel-scripts.com;
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: https://cdn.sanity.io https://www.googletagmanager.com https://www.google-analytics.com;
  font-src 'self' data:;
  connect-src 'self' https://www.google-analytics.com https://*.analytics.google.com https://*.google-analytics.com https://www.googletagmanager.com https://vitals.vercel-insights.com;
  frame-src 'self' https://www.googletagmanager.com;
  frame-ancestors 'self' https://*.sanity.studio;
  form-action 'self';
  base-uri 'self';
  object-src 'none';
  upgrade-insecure-requests;

X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=(), browsing-topics=()
Strict-Transport-Security: max-age=15552000   (already set in middleware, unchanged)
X-Powered-By: removed via poweredByHeader: false
Server: removed via Cloudflare Transform Rule
X-OpenNext: removed via Cloudflare Transform Rule
```

Notes:

- `style-src 'unsafe-inline'` is required by React inline `style` attributes and Next.js style injection. Removing it is a separate cleanup, not part of this spec.
- `img-src` includes `cdn.sanity.io` because `sanity-image` may emit direct CDN `srcset` URLs in addition to `next/image` proxying. Confirm during implementation and trim if unused.
- `frame-src` is only needed if GA injects an iframe. Confirm in report-only output and drop if no violations.
- The `studioUrl` value comes from `NEXT_PUBLIC_SANITY_STUDIO_URL`. If the Studio is later hosted on a custom domain, `frame-ancestors` must be updated in the same change.

## Code Style

Follow the existing project style: TypeScript, 2-space indentation, single quotes, trailing commas, named exports. Keep header values in one place rather than duplicating strings between `next.config.ts`, `middleware.ts` and tests.

Example shape if a shared module is used:

```ts
// frontend/app/lib/security-headers.ts
export const SECURITY_HEADERS = [
  {key: 'X-Content-Type-Options', value: 'nosniff'},
  {key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin'},
  {key: 'Permissions-Policy', value: 'camera=(), microphone=()'},
] as const
```

## Testing Strategy

Vitest is configured and already covers `next.config.ts` and `middleware.ts`, so the policy is testable without a browser.

- Unit: extend `frontend/app/next-config.test.ts` to assert the catch-all header rule contains each required header with the exact expected value, and that `poweredByHeader` is `false`.
- Unit: extend `frontend/app/middleware.test.ts` so the HTTPS pass-through case asserts the security headers are present on the response (or that HSTS is still stamped if headers live in `next.config.ts`).
- Unit: assert `frame-ancestors` includes the Sanity Studio origin and does not contain `'none'`.
- Regression: assert existing `X-Robots-Tag: noindex` rules for `/favicon.ico` and `/_next/static/:path*` still resolve.
- Manual: `curl -I` against a preview deployment to confirm headers survive OpenNext and the Cloudflare cache.
- Manual: open the Studio Presentation Tool and confirm the preview iframe renders.
- Manual: load the site with DevTools console open and confirm no CSP violations once enforced, and that GA and Speed Insights requests still fire.
- Report-only window: deploy with `Content-Security-Policy-Report-Only`, browse the main routes, review violations, then flip to enforcing.

## Boundaries

- Always: Keep `frame-ancestors` compatible with the Sanity Studio origin.
- Always: Keep the existing HTTPS redirect and HSTS behaviour in `middleware.ts` untouched.
- Always: Keep the existing `X-Robots-Tag` noindex rules for the favicon and static chunks.
- Always: Run lint, type-check, tests and build before treating the change as complete.
- Always: Verify headers on the deployed domain, not only in local dev.
- Ask first: Switching from report-only to enforced CSP.
- Ask first: Adopting nonce-based CSP (D1 option A), because it removes static caching.
- Ask first: Adding any new external origin to the CSP allowlist.
- Ask first: Changing Cloudflare zone settings or adding Transform Rules.
- Ask first: Removing `X-Frame-Options` if a stakeholder expects it for compliance paperwork.
- Never: Use `unsafe-eval` in the enforced policy.
- Never: Add `*` or `https:` as a blanket source in `script-src`.
- Never: Break Sanity visual editing or the contact form to make a scanner turn green.
- Never: Commit tokens, Cloudflare API keys or dashboard credentials.
- Never: Delete or weaken the existing redirect, HSTS or noindex behaviour.

## Success Criteria

- A single catch-all rule in `frontend/next.config.ts` sets `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy` on all HTML responses.
- `poweredByHeader: false` is set and `x-powered-by` is absent from production responses.
- `frame-ancestors` allows `'self'` and the Sanity Studio origin, and the Presentation Tool iframe loads without a frame error.
- Report-only deployment shows no violations on `/`, `/uslugi`, a service page, a post page and the contact form submit path.
- Enforced policy produces no console CSP errors on those routes.
- GA4 events (`phone_call`, `generate_lead`, `maps_click`, `navigation_click`) still fire when `NEXT_PUBLIC_GA_ID` is set.
- Vercel Speed Insights still reports.
- Contact form server action still submits successfully.
- `server` and `x-opennext` are gone from production responses after the Cloudflare Transform Rule, or the residual risk is documented and accepted.
- `pnpm --filter frontend lint`, `type-check`, `test` and `build` pass.
- Implementation touches at most three frontend source files plus tests, with any Cloudflare dashboard change documented as a manual step.

## Open Questions

Resolved 2026-12-01, implemented as recommended:

1. **D1 CSP mode**: report-only audit first, then enforced static policy with `'unsafe-inline'`. No violations were found, so it ships enforced.
2. **D2 frame protection**: `frame-ancestors` only, no `X-Frame-Options`.
3. **D3 edge cleanup**: the Cloudflare Transform Rule should remove `server` and `x-opennext`; not applied yet.
4. **Studio origin**: handled by trusting `https://*.sanity.studio` plus `NEXT_PUBLIC_SANITY_STUDIO_URL`, so no exact host is needed.

Still open:

5. **Hosting**: confirm production is Cloudflare only. `frontend/vercel.json` still exists, and if Vercel is also live, the `server` header removal needs a separate Vercel-level step.
