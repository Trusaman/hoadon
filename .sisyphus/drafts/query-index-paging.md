# Draft: Query Index Paging

## Requirements (confirmed)
- User reports upstream query only works within roughly one month / 30-31 days.
- Need software indexing and paging to fit that upstream limitation.
- Clarification: this is a hard upstream API limit of `thuedientu.gdt.vn` / GDT API; each query request's `tdlap` range must be within about one month.

## Technical Decisions
- UX decision: use one global aggregated table for multi-month query results; month splitting is hidden behind progress UI.
- Loading decision: fetch all data first, then paginate from the completed index.
- Storage decision: persist query index on server/database, not just browser memory.
- Recommended implementation shape: create a persisted query job/session model; client starts an index job, server records windows/status/page progress and results, client polls progress/results, UI paginates from persisted normalized invoice rows.

## Research Findings
- `src/app/authenticate/page.tsx:213-293`: live query currently sends exactly one `/api/query-invoices` request for selected status, or three parallel status requests via `queryAllStatusInvoices`; no query-time month splitting.
- `src/app/authenticate/page.tsx:413-661`: combined Excel export already splits multi-month ranges by calendar month, downloads each month sequentially, and tracks multi-month progress.
- The existing export split can be reused as a pattern, but query needs a separate paging/index model because table display currently renders only the response `datas` array directly.
- `src/app/authenticate/page.tsx:672-727`: `buildSearchQuery()` builds one `tdlap=ge` + one `tdlap=le` range; status filter includes `%20%20%20%20` padding in UI query, while export split uses unpadded `ttxly==status`.
- `src/app/api/query-invoices/route.ts:41-90`: server route forwards `sort`, `size`, and `search` to upstream but does not include `page` and does not split ranges.
- `src/lib/captcha-api.ts:504-581`: all-status query combines status 5/6/8 summaries but only keeps one page per status and sums count by current response shape.
- `sample-result.json:730`: sample URL shows upstream accepts `size=15`; no sample evidence yet for `page` parameter, but route passes arbitrary query params via `URLSearchParams`.
- Repo DB scan: no Prisma, Drizzle, Supabase, migration files, `.db` files, or database env usage found; server/database storage is new infrastructure.
- Vercel docs: App Router functions can set `maxDuration`, but long indexing work should account for serverless duration limits; use job/progress polling rather than blocking one UI request for large ranges.

## Open Questions
- RESOLVED: normal on-screen search aggregates all selected date range into one global paged table.
- RESOLVED: index should be stored server-side/database.
- RESOLVED: “Query Invoices” should fetch all data first, then paginate.
- What upstream `page` parameter should be used, and should `size` remain 15 or increase to a larger value for indexing?
- Which database/provider should be introduced for persisted index storage?

## Scope Boundaries
- INCLUDE: query date-window slicing, paging model, dedupe/indexing, progress/status display, export alignment, tests.
- EXCLUDE: authentication/captcha changes unless required by request lifecycle.
