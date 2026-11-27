# Frontend integrity

The [SHA-256 inventory](FRONTEND_SHA256.csv) contains the path, initial hash, final hash and comparison for all 1966 conservatively protected files. It includes all Git-tracked and non-ignored untracked starting files outside the two audited backend paths, so the protected count also includes unchanged backend, test and documentation files. This is an integrity inventory and does not measure line-by-line review coverage. Ignored build outputs, installed packages and local environment files are outside the inventory.

The [initial Git status](INITIAL_GIT_STATUS.txt) records pre-existing modifications and untracked files. The final status comparison found the location handler, its backend test and audit documentation as the only additional paths. The package manifest and lockfile hashes match the baseline. The test suite rewrote an already-modified documentation benchmark at `docs/audits/account-provider/performance.json`. The original bytes were recovered from a Git object and verified against the starting hash.

| Verification | Actual |
|---|---:|
| Starting files hashed, including both backend edit paths | 1968 |
| Files in the conservative protected inventory | 1966 |
| Conservative inventory checksum differences | 0 |
| Protected frontend checksum differences | 0 |
| Frontend files modified | 0 |
| Frontend files deleted | 0 |
| Frontend files renamed | 0 |
| Unauthorized files added outside audit documentation | 0 |
| CSS modifications | 0 |
| UI component modifications | 0 |
| Visual asset modifications | 0 |
| Client-side logic modifications | 0 |
| Unauthorized frontend dependency changes | 0 |

Browser screenshots and visual regression comparisons are unverified. Compatibility evidence includes the unchanged client source, automated render coverage and location handler tests with mocked dependencies. Hosted browser workflows remain unverified.

## Continuation baseline and checks

The [continuation manifest](CONTINUATION_SHA256.csv) records 1,979 starting paths and 1,961 conservatively protected paths with zero mismatches. The [continuation Git status](CONTINUATION_GIT_STATUS.txt) preserves the starting status. The original SHA-256 manifest, package files, location request handler and both benchmark or security report artifacts rewritten by the test suite in the disposable copy still match the continuation baseline.

| Verification | Actual |
|---|---:|
| Protected frontend files modified | 0 |
| Protected frontend files deleted | 0 |
| Protected frontend files renamed | 0 |
| Unauthorized frontend files added | 0 |
| CSS modifications | 0 |
| UI component modifications | 0 |
| Visual asset modifications | 0 |
| Client-side logic modifications | 0 |
| Unauthorized frontend dependency changes | 0 |
| Protected checksum differences | 0 |

Playwright passed the public and logged-out route checks at desktop and mobile widths. No equivalent screenshot baseline was available. Authenticated browser checks require an isolated working Auth and database stack.
