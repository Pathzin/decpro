# Audit changelog

- Enforced the existing location request-size budget during streaming in the backend route.
- Added a backend compatibility test for a maximum-size location request split across chunks.
- Recorded the starting Git status, protected file hashes, validation evidence and outstanding release gates in this directory.

## Continuation

- Required the verified Auth subject to match the authenticated administrator and sanitized membership diagnostics.
- Enforced the existing geocoder response limit while reading and added two backend regression cases across admin identity and geocoding.
- Made workspace image cleanup wait for both paired uploads, with a regression test for transport rejection.
- Executed the full suite in a disposable copy and recorded the coverage, endpoint, backlog and continuation integrity artifacts.

## Dependency remediation and admin route move (2026-11-27)

- With the owner's explicit authorization, upgraded `next` and `eslint-config-next` from 16.3.8 to 16.4.6, the patched release for GHSA-2464-fhr4-w9xw (critical), GHSA-p3m5-59mp-jv5r, GHSA-673q-mjm6-r5xr, GHSA-mfr8-8qww-v76h, GHSA-vc7v-qv4w-wrv8, GHSA-7qx7-33qx-rqx2, GHSA-f3mh-rxg3-f5g2, GHSA-pc58-hwjq-p385 and GHSA-rhh4-g77r-r9qj.
- Ran non-forced `npm audit fix`, which resolved the dev-only lint chain (zod GHSA-mrhx-c7xc-m3w5, minimatch GHSA-g3hv-75wg-m249 and the typescript-eslint entries). `npm audit` and `npm audit --omit=dev` both report 0 vulnerabilities.
- At the owner's request, moved the administration console from `/sitedoamor` to `/daniel/olimbo@@/decpro22`. Every admin guard is unchanged. The legacy path returns 404.
- Removed the admin path from `robots.txt` so it is no longer published. The proxy still sends `X-Robots-Tag: noindex, nofollow` for every `/daniel` path.
- Added `src/lib/admin-path.ts`. Older database triggers still store notification links under `/sitedoamor`, so they are rewritten to the new base when the notifications page reads them.
- Validation on Next 16.4.6:
  - 752/752 tests passed, 0 failed, 0 skipped.
  - `tsc --noEmit` passed and ESLint passed.
  - `next build` passed.
  - A local production smoke test returned the expected status for each route: admin login 200, admin pages 307 to admin login, `/sitedoamor` 404, `/admin` 404, and `/_next/image` for an SVG 400.
