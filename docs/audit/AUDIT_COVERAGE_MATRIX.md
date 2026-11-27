# Audit coverage matrix

The [file-level matrix](AUDIT_COVERAGE.csv) records module, responsibility, classification, security relevance, review status, findings, remediation, tests and limitations. The [endpoint inventory](BACKEND_ENDPOINTS.csv) records source declarations and their locations. SQL counts include repeated declarations and public helper functions. They represent a discovery list pending a comparison with effective Postgres RPC grants. Dynamically generated definitions and nonstandard exports require individual review.

First-party TypeScript, JavaScript, SQL, CSS, HTML and selected project configuration are in scope. Generated outputs, vendored dependencies, binaries, environment secrets and documentation are excluded from the review denominator. A file listed as in progress was inspected in part. Coverage counts completed source reviews only. Automated scans, enumeration and checksum comparisons do not count as completed reviews.

Endpoint statuses inherit the enclosing file review status and require individual confirmation. No complete hosted inventory of tables, RLS policies or Storage policies was available. Catalog and multi-role assertions from the local suite are reported independently of manual policy coverage.

| Measure | Count |
|---|---:|
| Source inventory | 670 |
| Completed file reviews | 21 |
| Partial reviews | 7 |
| Enumerated only | 642 |
| Completed review coverage | 3.13% |
| Route Handler methods discovered / assessed | 10 / 5 |
| Server Action exports discovered / assessed | 117 / 10 |
| Public SQL function declarations discovered / assessed | 432 / 6 |

Coverage is 21 completed file reviews divided by 670 enumerated source files. The [local database catalog](LOCAL_DATABASE_CATALOG.json) separately enumerates 83 tables, 146 policies, and 38 Storage policies within those 146. Those counts measure discovery. Completed semantic review counts are limited to the explicitly assessed SQL definitions in the endpoint inventory.
