# Test report

| Command | Baseline | Final |
|---|---|---|
| `npm.cmd test` | 748 passed | 749 passed |
| `npm.cmd run build` | Passed | Passed |
| `npm.cmd run lint` | Baseline lint and type-check process exited 0 | Passed independently |
| `npx.cmd --no-install tsc --noEmit --incremental false` | Launched after baseline lint in the same process | Passed independently |
| `npm.cmd audit --json` | Registry advisory request failed | Registry advisory request failed |
| `node --test --test-name-pattern='location' tests/public-marketplace-v2.test.mjs` | — | Both matching tests passed |

Both full test runs reported zero failed, cancelled or skipped tests. The single added test covers valid streamed location input at the exact supported size. The full suite also exercised PGlite migrations and catalog inspection, tenant fixtures, reservation capacity, financial calculations, mocked route contracts and server-rendered components.

The full suite rewrote a previously modified benchmark report under `docs/audits/account-provider/`. The report was recovered from a Git object and restored byte for byte against its initial SHA-256. Future verification should run the suite in a disposable checkout or save that report before running the suite.

Independent PostgreSQL backend concurrency, hosted Supabase Auth and Storage, external geocoding, browser screenshots and deployment were outside the executed tests. PostgreSQL executables and Docker were unavailable on PATH. The external advisory request failure prevents a dependency security conclusion.

## Continuation validation

| Command or check | Result |
|---|---|
| `npm.cmd test` in disposable copy | Final 752 passed, zero failed, cancelled or skipped. Three tests added. |
| `node --test tests/workspace.test.mjs` | 10 passed. The partial-upload regression failed before the production correction and passed afterward. |
| `npm.cmd run lint` | Passed |
| `npx.cmd --no-install tsc --noEmit --incremental false` | Passed |
| `npm.cmd run build` in disposable copy | Turbopack rejected the junction to the installed dependencies outside the copied project root. |
| `npm.cmd run build -- --webpack` in disposable copy | Failed fetching Geist and Geist Mono with network `EACCES`. Webpack also reported protected CSS-module selector errors. |
| `npm.cmd run build` in physical isolated copy with authorized network | Passed with default Turbopack, existing font downloads and an offline Supabase fixture endpoint. |
| `npm.cmd audit --json --fetch-retries=0 --cache <scratch>` | Sandboxed request failed with `EACCES`. Network-authorized retry found nine affected package entries. |
| Playwright at 1440×900 and 390×844 | Eight route checks passed. Public sign-in and search rendered. Events and administration redirected logged-out visitors to their sign-in pages. |

The first full run after implementation reported four failures. Three legacy mocks lacked the subject claim, and the previous development-diagnostic test expected raw database fields. Corrected the fixtures and strengthened the diagnostic assertion. Both known report-writing tests ran only in the disposable copy. Source hashes confirm that their original reports in the working tree remain intact.

The browser used an isolated offline backend endpoint and fallback fonts. Authenticated workflows, visual screenshot comparisons, hosted Storage, live geocoding and real multi-session PostgreSQL concurrency remain unverified.
