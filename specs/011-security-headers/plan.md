# Implementation Plan: Security Response Headers

**Spec**: [spec.md](spec.md)
**Created**: 2026-12-01
**Status**: Implemented locally, awaiting deploy and the Cloudflare edge rule

## Overview

Add a baseline security header set to the public Next.js frontend, remove framework fingerprinting headers where the repo can control them and document the Cloudflare-level step for the ones it cannot. Work is split so the header plumbing lands first, the CSP ships in report-only and only becomes enforcing after a violation check, and the edge header cleanup is a separate manual runbook step with its own verification.

Root `tasks/plan.md` and `tasks/todo.md` belong to spec 006 (opening hours) and still have open items, so this plan lives next to its spec like specs 002 and 004 do. Those root files are not touched.

## Current State (verified 2026-12-01)

| Check | Result | Source |
|---|---|---|
| `strict-transport-security` | `max-age=15552000` present | `curl -I` production, `frontend/middleware.ts` |
| `x-powered-by` | `Next.js` present | `curl -I` production |
| `x-opennext` | `1` present | `curl -I` production |
| `server` | `cloudflare` present | `curl -I` production |
| `content-security-policy` | absent | `curl -I` production |
| `x-content-type-options` | absent | `curl -I` production |
| `referrer-policy` | absent | `curl -I` production |
| `permissions-policy` | absent | `curl -I` production |
| Frame protection | absent | `curl -I` production |
| HTML caching | `cache-control: s-maxage=31536000`, `x-nextjs-prerender: 1` | `curl -I` production |
| Existing header config | `headers()` only sets `X-Robots-Tag: noindex` for `/favicon.ico` and `/_next/static/:path*` | `frontend/next.config.ts` |
| Existing header tests | `frontend/app/next-config.test.ts`, `frontend/app/middleware.test.ts` | repo |

## Decisions (resolved 2026-12-01)

Task 1 was answered by "implement it" against the recommendations below. The Studio host stays a wildcard (`https://*.sanity.studio`) plus whatever `NEXT_PUBLIC_SANITY_STUDIO_URL` points at, so a custom Studio domain needs no code change.

| Id | Decision | Taken |
|---|---|---|
| D1 | CSP mode | Report-only first, then enforced static policy with `script-src 'unsafe-inline'` and a host allowlist. The local audit found no violations, so the shipped constant enforces. |
| D2 | Frame protection | `frame-ancestors 'self' https://*.sanity.studio` plus the configured Studio origin, no `X-Frame-Options`. |
| D3 | Edge header cleanup | Remove `server` and `x-opennext` at the Cloudflare zone. Not applied yet, tracked as Task 6. |

## Local Audit Results (2026-12-01)

Method: production build (`pnpm --filter frontend build`), served with `next start`, reached through a local reverse proxy that sets the production Host and `cf-visitor` scheme so the middleware does not redirect, then loaded in Chrome DevTools against `/`, `/uslugi` and `/uslugi/remont-lazienki`, first in report-only, then enforced.

| Check | Result |
|---|---|
| `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, CSP | present on `/`, `/uslugi`, `/uslugi/[slug]`, `/robots.txt`, `/sitemap.xml`, `/favicon.ico` |
| `X-Robots-Tag: noindex` on the favicon rule | still applied |
| `x-powered-by` | absent |
| Static caching | unchanged, `cache-control: s-maxage=31536000`, `x-nextjs-prerender: 1` |
| CSP violations under report-only | none |
| CSP violations under enforcement | none (the `upgrade-insecure-requests` directive was stripped by the local http harness only; it stays in the shipped policy) |
| GA4 `gtag.js` | loaded from `googletagmanager.com` under the policy |
| Sanity Live `EventSource` | allowed by `connect-src`; the local 400 is the project CORS list not knowing the temporary proxy origin, not a CSP block |
| Vercel Speed Insights | `/_vercel/speed-insights/script.js` 404s on this self-hosted runtime, pre-existing and unrelated to CSP (MIME `text/html`) |
| Contact form | not submitted during the audit, still needs one manual submit after deploy |
| Presentation Tool iframe | not exercised locally, still needs one manual check after deploy |

## Architecture Decisions

- **Where headers live.** `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` and CSP go into a single catch-all `headers()` rule in `frontend/next.config.ts`, because that applies to prerendered pages and assets without extra runtime work. HSTS stays in `middleware.ts` where it already works. The existing `X-Robots-Tag` rules stay untouched and Next merges them with the catch-all.
- **One source of truth for values.** Header keys and values live in `frontend/app/lib/security-headers.ts` so `next.config.ts` and the tests cannot drift.
- **CSP rollout behind one constant.** The policy is built once and the header name (`Content-Security-Policy-Report-Only` versus `Content-Security-Policy`) is a single exported constant. Enforcing is a one-line change plus test update, not a rewrite.
- **Development differs from production.** Next.js dev mode needs `'unsafe-eval'` for source maps and HMR, so the policy adds it only when `process.env.NODE_ENV !== 'production'`. Enforced production policy never contains `unsafe-eval`.
- **Verified external origins to allowlist.** `https://cdn.sanity.io` (`sanity-image` emits direct CDN URLs, not only `next/image`), `https://*.api.sanity.io` (`SanityLive` opens a browser `EventSource` to the project API host for live events), `https://www.googletagmanager.com`, `https://www.google-analytics.com`, `https://*.analytics.google.com`, `https://va.vercel-scripts.com`, `https://vitals.vercel-insights.com`. Google Fonts are self-hosted by `next/font`, so no font origin is needed.
- **No `X-Frame-Options`.** `frame-ancestors` is the working control. `ALLOW-FROM` is dead in modern browsers and the Studio is a different origin, so `SAMEORIGIN` would break visual editing.
- **`x-powered-by` is a repo change, `server` is not.** `poweredByHeader: false` in `next.config.ts`. Cloudflare injects `server` after the Worker responds, so only a zone Transform Rule removes it. That is documented as a manual step with its own verification task, not silently assumed.
- **No nonce in this plan.** A nonce forces per-request HTML and removes the current year-long CDN cache on documents. That trade is recorded in the spec as a rejected option unless D1 flips.

## Dependency Graph

```text
T1 decisions (D1, D2, D3, Studio host, hosting target)
    |
    v
T2 security-headers module + tests
    |
    v
T3 next.config wiring + tests        (static headers, poweredByHeader false)
    |
    v
T4 CSP report-only + dev-aware policy + tests
    |
    v
T5 preview deploy, report-only violation audit (manual)
    |
    v
T6 flip to enforcing + functional verification (GA, Speed Insights, form, Studio iframe)
    |
    v
T7 Cloudflare Transform Rule (manual, dashboard)
    |
    v
T8 production curl matrix + final quality gates
```

## Task List

### Phase 1: Decisions

#### Task 1: Confirm the three decisions and the external facts

**Description:** Record the answers to D1, D2, D3, the deployed Studio host and the production hosting target. These determine the CSP header name, the `frame-ancestors` value and whether an edge rule is needed at all.

**Acceptance criteria:**
- [ ] D1 recorded: report-only then static policy, or nonce-based.
- [ ] D2 recorded: `frame-ancestors` only, or `X-Frame-Options` included.
- [ ] D3 recorded: which edge headers are removed, and who applies the Cloudflare rule.
- [ ] Deployed Studio host captured (the value behind `SANITY_STUDIO_STUDIO_HOST` or the `*.sanity.studio` slug).
- [ ] Production hosting confirmed as Cloudflare only, or `frontend/vercel.json` noted as a second target needing its own `server` header step.

**Verification:**
- [ ] Answers written into this plan's Open Questions section and the spec updated if a recommendation is rejected.
- [ ] No code changed.

**Dependencies:** None

**Files likely touched:**
- `specs/011-security-headers/plan.md`
- `specs/011-security-headers/spec.md` (only if a recommendation is rejected)

**Estimated scope:** XS

### Checkpoint: Decisions

- [ ] All five facts above are answered.
- [ ] Human approves proceeding to Phase 2.

### Phase 2: Header Foundation

#### Task 2: Add the security headers module with tests

**Description:** Create `frontend/app/lib/security-headers.ts` exporting the static header list and a `buildContentSecurityPolicy()` function that takes the Studio origin and environment into account. Write unit tests first.

**Acceptance criteria:**
- [ ] Module exports header key and value pairs for `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy` with the exact values from the spec.
- [ ] `buildContentSecurityPolicy()` returns `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `upgrade-insecure-requests` and the allowlisted origins for script, style, img, font, frame and connect.
- [ ] `connect-src` includes `https://*.api.sanity.io` so `SanityLive` events keep working.
- [ ] `frame-ancestors` includes `'self'` and the Studio origin, never `'none'`.
- [ ] `'unsafe-eval'` appears only when `NODE_ENV !== 'production'`.
- [ ] `script-src` never contains `*`, `https:` or `unsafe-eval` in production.

**Verification:**
- [ ] `pnpm --filter frontend test` passes with new tests.
- [ ] `pnpm --filter frontend type-check` passes.
- [ ] `pnpm --filter frontend lint` passes.

**Dependencies:** Task 1

**Files likely touched:**
- `frontend/app/lib/security-headers.ts`
- `frontend/app/lib/security-headers.test.ts`

**Estimated scope:** S

#### Task 3: Wire headers into next.config and disable powered-by

**Description:** Add the catch-all `headers()` rule that applies the module's headers to `/:path*`, set `poweredByHeader: false`, and extend the existing config test to cover the new rule while proving the `X-Robots-Tag` rules still resolve.

**Acceptance criteria:**
- [ ] `frontend/next.config.ts` has a `/:path*` rule whose headers include the static set plus the CSP header.
- [ ] `poweredByHeader: false` is set.
- [ ] Existing `/favicon.ico` and `/_next/static/:path*` noindex rules are unchanged and still returned.
- [ ] Tests assert exact header values, not just presence.

**Verification:**
- [ ] `pnpm --filter frontend test` passes.
- [ ] `pnpm --filter frontend type-check` and `lint` pass.
- [ ] `pnpm --filter frontend dev`, then `curl -sSI http://localhost:3000/` shows the new headers and no `x-powered-by`.

**Dependencies:** Task 2

**Files likely touched:**
- `frontend/next.config.ts`
- `frontend/app/next-config.test.ts`

**Estimated scope:** S

### Checkpoint: Header Foundation

- [ ] Local responses carry every required header.
- [ ] CSP is report-only at this point, nothing is blocked yet.
- [ ] Tests, type-check and lint are green.

### Phase 3: CSP Rollout

#### Task 4: Deploy a preview and audit report-only violations

**Description:** Build and deploy a preview, then browse the real routes with DevTools open to collect CSP violations while the policy is report-only. Adjust only the allowlist, never the enforcement.

**Acceptance criteria:**
- [ ] Report-only violations collected on `/`, `/uslugi`, one `/uslugi/[slug]` page, one `/posts/[slug]` page, the contact form submit and the Studio Presentation Tool preview.
- [ ] Each reported origin is either added with a documented reason or confirmed unnecessary and removed.
- [ ] Contact form submission and GA events behave as before.

**Verification:**
- [ ] `pnpm --filter frontend build` passes.
- [ ] Manual DevTools console review recorded in this plan (list of blocked URLs, if any).
- [ ] `curl -sSI` on the preview shows `content-security-policy-report-only` and no enforcing header.

**Dependencies:** Task 3

**Files likely touched:**
- `frontend/app/lib/security-headers.ts` (allowlist corrections only)
- `specs/011-security-headers/plan.md` (violation log)

**Estimated scope:** S

### Checkpoint: Report-Only Audit

- [ ] Violation list is empty or fully explained.
- [ ] Human approves flipping to enforcing.

#### Task 5: Flip CSP to enforcing and verify features still work

**Description:** Switch the exported header name from report-only to enforcing, update tests and run the functional checks that a CSP can break: analytics, speed insights, form submission and the Sanity preview iframe.

**Acceptance criteria:**
- [ ] Enforced `Content-Security-Policy` is served on HTML responses and no report-only header remains.
- [ ] No CSP console errors on the audited routes.
- [ ] GA4 events `phone_call`, `generate_lead`, `maps_click` and `navigation_click` still fire when `NEXT_PUBLIC_GA_ID` is set.
- [ ] Vercel Speed Insights still sends.
- [ ] Contact form server action still submits.
- [ ] Sanity Presentation Tool iframe still renders the site and visual editing works.
- [ ] `x-powered-by` absent from the deployed response.

**Verification:**
- [ ] `pnpm --filter frontend test`, `type-check`, `lint`, `build` all pass.
- [ ] Manual checks above recorded with the date and environment.

**Dependencies:** Task 4

**Files likely touched:**
- `frontend/app/lib/security-headers.ts`
- `frontend/app/lib/security-headers.test.ts`

**Estimated scope:** S

### Checkpoint: Enforced CSP

- [ ] Every header from the spec is live on the deployed domain.
- [ ] No functional regression in analytics, form or Studio preview.
- [ ] Human reviews before the edge cleanup.

### Phase 4: Edge Cleanup and Release

#### Task 6: Apply the Cloudflare Transform Rule

**Description:** Document and apply the zone-level rule that removes `server` and, if approved, `x-opennext` from responses. This is a dashboard change, not repo code.

**Acceptance criteria:**
- [ ] Runbook written in the spec or plan with the exact rule name, action and headers to remove.
- [ ] Rule applied by the account owner (or explicitly deferred with the residual risk accepted).
- [ ] Rule does not remove HSTS or any security header added in this change.

**Verification:**
- [ ] `curl -sSI https://hydraulik-czestochowa-24.pl/` no longer shows the removed headers.
- [ ] `strict-transport-security` and the new security headers are still present.

**Dependencies:** Task 5

**Files likely touched:**
- `specs/011-security-headers/plan.md` (runbook)
- Cloudflare dashboard (manual)

**Estimated scope:** XS

#### Task 7: Production verification and close-out

**Description:** Run the full header matrix against production, confirm no regressions and mark the spec success criteria as met.

**Acceptance criteria:**
- [ ] Production response includes CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` and `frame-ancestors`.
- [ ] Production response has no `x-powered-by` and no removed edge headers.
- [ ] Sitemap, robots.txt and the noindex asset rules still behave correctly.
- [ ] Spec success criteria checklist is fully ticked or exceptions are documented.

**Verification:**
- [ ] `curl -sSI` matrix recorded in the plan.
- [ ] `pnpm --filter frontend lint`, `type-check`, `test` and `build` pass on the final commit.
- [ ] Studio Presentation Tool and the contact form re-checked on production.

**Dependencies:** Task 6

**Files likely touched:**
- `specs/011-security-headers/plan.md`
- `specs/011-security-headers/spec.md` (status only)

**Estimated scope:** XS

### Checkpoint: Complete

- [ ] All spec success criteria met.
- [ ] No task exceeded three source files.
- [ ] Ready for `/code-review`.

## Parallelization Opportunities

- Tasks 2 and 3 are sequential because the config imports the module.
- Task 6 is independent of Tasks 4 and 5 in terms of code, but should follow the enforced CSP deploy so the verification matrix is run once against the final state.
- Documentation updates can happen alongside any task.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| CSP breaks `SanityLive` events (`EventSource` to `*.api.sanity.io`) | High | `connect-src` allowlists `https://*.api.sanity.io` and Task 5 explicitly checks live updates |
| `frame-ancestors` breaks Sanity Presentation Tool | High | Allowlist the Studio origin, verify in Task 5, never use `'none'` |
| Report-only never gets flipped, leaving no protection | Medium | Task 5 is a required gate, not optional polish |
| `next.config` headers not applied to prerendered OpenNext responses | Medium | Local curl check in Task 3 and preview check in Task 4, fallback is to set headers in `middleware.ts` |
| Cloudflare caching serves a stale response without new headers | Medium | Verify with cache-busting query and after purge, record in Task 7 |
| GA blocked by CSP, losing lead attribution | High | Explicit allowlist for `googletagmanager.com` and analytics endpoints, plus an event check in Task 5 |
| Removing `server` at the edge removes other headers by accident | Medium | Rule targets specific header names only, verified by full curl matrix |
| Dev mode CSP noise slows local work | Low | `'unsafe-eval'` only outside production, enforced policy stays clean |
| Vercel deployment also live, `server` header remains there | Low | Task 1 confirms hosting target, documented follow-up if Vercel is live |

## Open Questions

1. ~~D1: CSP mode~~ Resolved: report-only audit first, then enforced static policy with `'unsafe-inline'` and the verified allowlist. `CSP_HEADER` is the single rollback switch.
2. ~~D2: frame protection~~ Resolved: `frame-ancestors` only, no `X-Frame-Options`. The hosted Studio wildcard plus `NEXT_PUBLIC_SANITY_STUDIO_URL` cover hosted and local Studio.
3. ~~D3: edge cleanup~~ Resolved: remove `server` and `x-opennext` at the Cloudflare zone. Pending someone with dashboard access (Task 6).
4. ~~Studio host~~ Resolved without needing the exact host: `https://*.sanity.studio` is always trusted, a custom domain would come from `NEXT_PUBLIC_SANITY_STUDIO_URL`.
5. Hosting target: still unconfirmed. `frontend/vercel.json` exists but every deployed-URL check so far points at Cloudflare Workers/OpenNext. If Vercel is also live, `server` needs a separate Vercel-level removal.
