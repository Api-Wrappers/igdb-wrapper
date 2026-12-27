---
"@api-wrappers/igdb-wrapper": major
---

Results now match their types, and errors say what went wrong. See `docs/migrating-to-v2.md` for every breaking change.

- `select()` returns exactly the shape you wrote, and `fields()` infers its result from the paths. Misspelled fields no longer compile.
- Relations are typed as ids until you ask for their fields, lists keep their list type, and missing fields are `undefined` in the types too.
- Raw `|` conditions no longer absorb their neighbours, `in([])` matches nothing without a request, and `paginate()` respects `limit()`.
- Errors keep their status, cause, and IGDB's explanation. Revoked tokens are replaced automatically, and the client secret is no longer sent in the URL.
- Every method accepts `signal`, `timeoutMs`, and `deadlineMs`.
- New: `findByIds()`, `findBySlug()`, `exists()`, typed multi-query results, `tokenStore`, the award, executable, and logo endpoints, and helpers for release dates, store ids, websites, and webhook secrets.
- Models are generated from IGDB's published schema.
- Requires Node.js 22 or newer.
