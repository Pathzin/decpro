# Security audit

| Severity | Finding | Impact and disposition |
|---|---|---|
| Medium | The location route consumed the entire body before enforcing its size limit. | A public request could cause excess application-side buffering before coordinates and quota were checked. The handler now accumulates at most 256 bytes and cancels the stream when it detects overflow. Existing mocks verify normal requests, coordinate rejection and cache headers. Host-level limits and behavior under load remain unverified. |
| Medium | Administrator challenge relies on a static knowledge factor in addition to password authentication. | The same answer is reusable. The current short-lived session proof, bcrypt verification and database-backed attempt quota reduce risk. Hosted MFA enrollment and enforcement require a separate compatible rollout, including the protected verification interface. |

Reviewed the identity and active-workspace gates, session-bound admin proof, privileged challenge issuance, location RPC, company-name availability authorization and selected database grants. Existing fixture tests provide evidence for tested tenant and admin boundaries. Full route, function and policy coverage and hosted settings remain unverified. No severity conclusions apply to those unreviewed areas.

The advisory registry request failed, so package vulnerability status remains open. Supply-chain remediation also depends on the frontend contract for shared dependencies. Production validation requires an isolated full Supabase stack and separate staging accounts.

Reference [OWASP API Security Top 10](https://api-security.owasp.org/editions/2023/en/0x11-t10/).

## Continuation findings

- **ADMIN-01, defense in depth.** The administrator guard now compares the Auth user ID with the subject of the verified JWT before accepting its session ID. The prior password login already did this. The source review did not establish a reachable authorization bypass.
- **ADMIN-02, low.** Development membership errors previously logged database-controlled details. Both membership checks now emit a fixed diagnostic. The diagnostic test confirms that private message, detail and hint text is absent.
- **ADMIN-03, medium, partially mitigated.** Both static answers are compared with bcrypt on the server. An atomic, per-admin database limit allows five attempts per 15-minute window across both challenge stages. The base HMAC cookie and database grant are bound to the user and session, and the grant checks the live session, administrator flag, expiry and credential version. The sensitive grant additionally checks account access, the base grant and a five-minute expiry. Logout revokes the base grant. Those controls limit reuse of session proofs, while the shared knowledge answers remain reusable across sessions. Password-provider throttle configuration and hosted revocation remain unverified. Supabase TOTP involves enrollment, verification, recovery and consistent enforcement of the verified AAL2 claim in application and database boundaries. [Supabase Auth MFA](https://supabase.com/docs/guides/auth/auth-mfa)
- **GEO-01, low.** The geocoding client now applies its 64 KiB response limit during streaming, before buffering the entire upstream response. The existing five-second timeout and null fallback still apply. A successful UTF-8 response split across chunks is covered.

## Dependency advisory triage

The sandboxed npm audit retry reached DNS but failed with `EACCES`. The network-authorized retry completed and reported nine affected package entries, one critical, one high and seven moderate. Counts are npm's package entries, which include transitive effects. The installed Next.js is 16.3.8. Both the application and Next.js resolve to sharp 0.35.5 locally, which meets the critical image-optimizer advisory's published sharp workaround. Confirm the version in the deployed Linux artifact. [Critical image optimizer advisory](https://github.com/advisories/GHSA-2464-fhr4-w9xw)

Next.js 16.3.8 is also within the affected ranges for the following moderate advisories. No active exposure was demonstrated. The reviewed public image routes reconstruct responses from Storage blobs. A source scan found no explicit Edge route runtime or Cache Components directives, which is preliminary evidence only.

- Self-hosted image optimizer SVG processing. Assess the configured optimizer and qualify a patched shared Next.js version before release. [SVG advisory](https://github.com/advisories/GHSA-7qx7-33qx-rqx2)
- Upstream response forwarding. Assess self-hosted reverse proxy configurations and any route that exposes a fetched response. [Response forwarding advisory](https://github.com/advisories/GHSA-pc58-hwjq-p385)
- Edge runtime cookie response headers. Verify the runtime used by deployed cookie-setting routes. [Edge cookie advisory](https://github.com/advisories/GHSA-f3mh-rxg3-f5g2)

These moderate advisories list 16.4.5 as the patched version for the 16.x line. The full [npm advisory result](NPM_AUDIT.json) recommends 16.4.6 for the installed framework. The high finding is Zod 4.6.5, reached through the ESLint React Hooks plugin in the inspected installed tree. The seven moderate entries are the minimatch advisory and its lint dependency effects. Application runtime reachability of those development dependencies was not established. The framework and lockfile updates remain open under the frontend protection scope. [Zod advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) · [minimatch advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249)
