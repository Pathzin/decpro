# Backend bug fix report

The public location handler applied its body-size limit after reading the complete stream. The handler now copies incoming data into a fixed-size buffer, checks each chunk before copying, and requests cancellation when the next chunk crosses the limit. The same URL, method, JSON fields, status codes and cache behavior are retained. The limit now measures bytes, the unit used by Content-Length.

The existing route tests exercise valid coordinates and malformed coordinate values with mocked database and geocoding calls. The added test verifies a legitimate request split across chunks at the exact byte limit and checks the response and cache header. The overflow path was reviewed in source. End-to-end host behavior and geocoding availability remain unverified.

## Continuation

The Geoapify client now stops accumulating response bytes at its existing 64 KiB budget. The new test verifies that a multibyte city name split across response chunks still resolves correctly. The admin guard also rejects contradictory verified identity state, and membership diagnostics no longer contain raw database fields. The admin test fixture now represents the subject that the real Auth provider supplies.

When one workspace image upload rejected, the paired upload could complete after the action had exited, leaving an unlinked object. The handler now waits for both upload outcomes and attempts removal of both paths before returning the existing upload error. The regression test verifies that cleanup follows completion of the surviving upload and that the record is never written. Remote cleanup can still fail if Storage is unavailable.
