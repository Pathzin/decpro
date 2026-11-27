# Production readiness

Production readiness remains unverified. The local build and tests cover only the scenarios in the test report. Release gates include reviewing outstanding security findings, comparing migration history and grants against an isolated staging Supabase project, running authenticated role and Storage checks, checking registry advisories, testing concurrent reservations with independent Postgres sessions and verifying browser workflows.

- Configure staging and production with separate Supabase projects and matching DECPRO_ENV, DECPRO_SUPABASE_HOST and DECPRO_SITE_URL. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to the matching project. Keep NEXT_PUBLIC_SITE_URL aligned when it is used.
- Configure ADMIN_CHALLENGE_SECRET, ADMIN_SECURITY_QUESTION, ADMIN_SECURITY_ANSWER_HASH and SUPABASE_SERVICE_ROLE_KEY on the server. Review the documented ADMIN_SENSITIVE_DATA_HASH and the optional Geoapify, AI and push settings in the environment template before enabling those features.
- Verify HTTPS, redirect allowlists, callback domains, session behavior, provider credentials and ingress request limits in staging.
- Compare existing migration history and run pending migrations in version order in staging. This audit adds no migration. Confirm backups and restore capability before separately authorizing any deployment with pending migrations. Verify Storage backup and restoration independently of database metadata.
- If the route change regresses, redeploy the previous known-good application artifact. No schema rollback is needed for this change. Review errors, location API status rates and resource usage after deployment.

Scores are marked unverified where evidence is incomplete. A supported score would use the fraction of predefined applicable controls verified, with security gates evaluated separately before release.

| Category | Score |
|---|---|
| Application security | Unverified |
| Backend security | Unverified |
| Authentication | Unverified |
| Authorization | Unverified |
| Multi-tenant isolation | Unverified |
| Database integrity | Unverified |
| Backend code quality | Unverified |
| Backend performance | Unverified |
| Automated testing | Unverified |
| Production readiness | Unverified |

## Continuation release gates

The final isolated automated suite passed 752 tests and the standard Turbopack production build passed. The advisory scan completed and identified affected framework and lint dependencies. Remaining gates include dependency remediation, matching staging Supabase project access, independent PostgreSQL concurrency, authenticated browser workflows and a separately authorized admin MFA rollout. Verify the effective deployed sharp version and evaluate the self-hosted framework advisories before release. The [audit backlog](AUDIT_BACKLOG.md) lists the next source paths and verification steps.
