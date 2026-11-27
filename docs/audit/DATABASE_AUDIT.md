# Database audit

DecPro uses Supabase Auth with Postgres tables, RLS policies and RPCs. Application server reads and actions generally use the request's authenticated client. Administrative challenge issuance uses a separate server-side privileged client following a session check. The administrative companies source view explicitly revokes direct access from anonymous and authenticated roles and is consumed by administrative RPCs.

Existing PGlite suites exercise selected anonymous and authenticated policies with different tenant identities, cross-tenant foreign-key rejection, private Storage policies, capacity checks and financial integrity. Covered financial cases include installment totals, partial receipts, idempotency, balance updates and ledger consistency. Fixture Storage checks cover policy logic. Hosted object serving and signed URL behavior require a staging Supabase project.

The inventory fixture covers serialized requests and reservation capacity. The independent-backend concurrency script needs local PostgreSQL executables. A complete grant, definer-function and schema inventory and hosted migration drift comparison remain outstanding. This change set contains no SQL migrations, RLS or Storage changes.

Reference [Supabase RLS documentation](https://supabase.com/docs/guides/database/postgres/row-level-security).

## Continuation

Inspected the base and sensitive administrator grant definitions, their search paths, session checks, issuance grants, expiry and revocation relationship. These were targeted SQL checks. The migration declarations inventory is pending an effective catalog comparison. Two public image GET handlers and request-scoped signed URL batching were inspected. Hosted Storage signing and object access remain unverified.

The connected Supabase account listed a project whose ID differs from the application's configured project. No hosted inspection or mutation was performed. The final isolated suite covered existing local RLS, financial and tenant fixtures. No independent PostgreSQL server executables or Docker were found in the checked locations. No database migration was changed.

Workspace uploads now attempt paired object cleanup on either returned errors or rejected upload promises. This is an application-side correction. Direct hosted bucket behavior and reclamation of historical orphan objects remain outside the validated scope.

The [effective local catalog](LOCAL_DATABASE_CATALOG.json) enumerates 83 tables, 146 policies including 38 in Storage, and 590 non-extension public or private functions from the full migration fixture. The inventory records policy expressions, function settings and role execution permissions. The only enumerated table without RLS is the fixture's Storage bucket metadata table. These are inventory results. Object-by-object semantic review and hosted comparison remain open.
