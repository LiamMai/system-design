# Topic 1: Slow query

## Problem

Shoppers search the catalog during a sale. The table has **1,000,000 products** and only a primary key.

```
GET /products/search?q=Camera&page=500
```

The endpoint (EF Core) does `Where(Name.Contains(q))` → `CountAsync()` → `OrderBy(Price)` → `Skip/Take` (page size 20).

## Numbers before the fix (2026-12-01)

k6, 30 s per step, random word + random page 1–500 ([loadtest/search.js](../loadtest/search.js)). One laptop, API + database + k6 on the same machine.

| Users at once | Requests/s | Median | p95 | Max | Failed |
|---|---|---|---|---|---|
| 1 | 2.9 | 0.34 s | 0.38 s | 0.44 s | 0% |
| 10 | 3.3 | 2.9 s | 4.2 s | 5.0 s | 0% |
| 50 | 3.3 | 13.0 s | 34.2 s | 34.5 s | 5% |

![chart](img/topic1-before.svg)

**What it shows:** throughput is flat at ~3.3 requests/s. More users don't get more work done; they only wait in a longer line. The database is the bottleneck.

## Why it is slow (to confirm with the real SQL and the query plan)

1. `Contains` → `LIKE '%Camera%'`: a leading `%` can't use a normal index, so every search scans all rows.
2. `CountAsync()` counts all ~100,000 matches on every page.
3. `OrderBy(Price)` with no index → a sort of every match, every time.
4. `Skip(9980)`: deep offset pages read and throw away rows before the 20 they return.
5. Bug found on the way: many products share one price, so `OrderBy(Price)` alone gives an unstable page order (needs a tie-breaker).

## Fix

_Next session._

## Numbers after the fix

_Next session._

## Trade-offs

_Next session._
