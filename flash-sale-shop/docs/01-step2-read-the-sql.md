# Topic 1, step 2: read the SQL EF Core sends

**Idea:** before you fix a slow query, look at **what SQL runs** and **how the database runs it**.
LINQ hides both. Guessing the fix without them is guessing.

```mermaid
flowchart LR
  A["LINQ in C#<br/>Where(Name.Contains(q))<br/>OrderBy(Price).Skip.Take"] -->|EF Core translates| B["SQL text<br/>LIKE @q ... ORDER BY Price<br/>OFFSET ... FETCH"]
  B -->|sent to| C["SQL Server optimizer<br/>picks a plan"]
  C --> D["Plan<br/>Clustered Index Scan → Sort"]
  D --> E["Cost<br/>logical reads, ms"]
  B -.->|see it: ToQueryString / console log| You((You))
  D -.->|see it: STATISTICS PROFILE| You
  E -.->|see it: STATISTICS IO / TIME| You
```

## 1. Run

Terminal 1: start the database and the API (same as [the main README](../README.md); seed the data first if you have not):

```powershell
cd flash-sale-shop   # from the repo root
$env:MSSQL_SA_PASSWORD = "<your local password>"
docker compose up -d
$env:ConnectionStrings__Default = "Server=localhost,1433;Database=FlashSale;User Id=sa;Password=$env:MSSQL_SA_PASSWORD;TrustServerCertificate=True"
dotnet run --project src/FlashSale.Api
```

Terminal 2: see the SQL, two ways:

```powershell
# a) without running it (ToQueryString)
curl.exe "http://localhost:5044/products/search/sql?q=Camera&page=500"
# b) run the search; then read terminal 1: "Executed DbCommand (... ms)" + the SQL + the values
curl.exe -s -o NUL "http://localhost:5044/products/search?q=Camera&page=500"
```

Terminal 2: see the plan + the cost, save it to a file:

```powershell
cd flash-sale-shop   # from the repo root
docker compose exec db /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$env:MSSQL_SA_PASSWORD" -C -W -i /scripts/plan-search.sql | Out-File -Encoding utf8 -Width 4000 docs/topic1/plan-1-no-index.txt
node db/plan-chart.js
```

## 2. What you should see

- **(a)** One `SELECT ... WHERE [p].[Name] LIKE @... ESCAPE N'\' ORDER BY [p].[Price] OFFSET @... ROWS FETCH NEXT @... ROWS ONLY`. `Contains` became `LIKE '%Camera%'`; `Skip/Take` became `OFFSET/FETCH`.
- **(b)** In terminal 1: **2** commands per request: `SELECT COUNT(*)` and the page query, each with its own ms.
- **Plan file:** for both queries, `Clustered Index Scan` (reads the whole table) and a `Sort` for the page query. `logical reads` near the full table size for **each** query.
- **Chart:** `docs/img/topic1-reads.svg`, one bar per `plan-*.txt` file.

## 3. Change one thing

Pick **one**, run the plan script again, and save it as a **new** file (`plan-2-<what>.txt`), then `node db/plan-chart.js`:

1. In `db/plan-search.sql`, set `@category = N'Electronics'`. Do reads go down? (Guess first.)
2. Set `@skip = 0` (page 1 instead of page 500). Does the Sort get cheaper? Do reads change?
3. Set `@q = N'Camera%'` (starts with, not contains). Does the plan change? (Guess first: there is no index on Name yet.)

## 4. What happened

Write down 4 things: what you changed, reads before → after, plan before → after, and **why** it changed (or why not).

_Our run:_

| Changed | Reads before → after | Plan before → after | Why |
|---|---|---|---|
| `@category = N'Electronics'` (no index) | 23,702 → 23,702 | Clustered Index Scan → same | No index on Category: SQL Server must still read every row to check it. Time fell (350 → 82 ms) only because fewer rows matched, so there was less to count and sort. |
| + index `(Category, Price) INCLUDE (Name)` | 23,702 → 13,726 | COUNT: Scan → **Index Seek** · page: still Scan + Sort | The COUNT is covered by the index (1,875 reads). The page query needs `Stock` and `CreatedAt`, which are not in the index, so SQL Server chose a full scan over ~10,000 key lookups. |

Lesson: an index only helps a query it **covers** (or one that needs few lookups).

## Proof

- Real output: `docs/topic1/plan-*.txt` · chart: `docs/img/topic1-reads.svg` (rebuilt from the plan files each run).
- EF Core docs: `ToQueryString` lets you see "the SQL that the query would execute" ([EF Core 5.0 what's new](https://learn.microsoft.com/en-us/ef/core/what-is-new/ef-core-5.0/whatsnew#simple-logging-and-improved-diagnostics)).
- Parameter values in the log: `EnableSensitiveDataLogging()` ([EF Core simple logging](https://learn.microsoft.com/en-us/ef/core/logging-events-diagnostics/simple-logging)). Local lab only: never in production.
- SQL Server docs: `logical reads` = "Number of pages read from the data cache." ([SET STATISTICS IO](https://learn.microsoft.com/en-us/sql/t-sql/statements/set-statistics-io-transact-sql))
