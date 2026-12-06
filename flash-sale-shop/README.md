# flash-sale-shop

An e-commerce API built to survive **flash sales**: huge traffic for a short time.
Each topic is a system design lab with real numbers:

**reproduce the problem → learn the fixes → build one → measure again.**

## Topics

| # | Topic | Problem | Status |
|---|---|---|---|
| 1 | [Slow query](docs/01-slow-query.md) | Product search over 1,000,000 products | 🟡 index added; the load-test search is not fixed yet |
| 2 | Race conditions | 1,000 buyers, 10 items left → oversell | |
| 3 | Cache (Redis) | Product page with huge read traffic | |
| 4 | Load balancing | One API copy can't take the sale traffic | |
| 5 | Message queue (RabbitMQ) | Order writes overload the database | |
| 6 | Event streaming (Kafka) | Order events to stock, payment, email | |
| 7 | Monolith vs microservices | Split Order / Inventory / Payment? | |

## Latest result: topic 1, before the fix

![Product search response time vs users at once, before the fix](docs/img/topic1-before.svg)

_**Median** = the middle wait time: half of the requests were faster. **p95** = 95% of the requests were faster; the slowest 5% waited longer._

With 50 users searching at once, half of them wait **13 s or more**, and 5% of requests fail.
The API never does more than **~3.3 searches per second**, however many users come. Details: [docs/01-slow-query.md](docs/01-slow-query.md).

## Step 2 result: what SQL Server reads (proof from the query plan)

![Pages SQL Server reads per search, before and after the index](docs/img/topic1-reads.svg)

Each bar = one run of [db/plan-search.sql](db/plan-search.sql) (the 2 queries the search sends: COUNT + page). Raw output: [docs/topic1/](docs/topic1/).

| Run | Reads | Plan | What it shows |
|---|---|---|---|
| 1-no-index | 23,702 | Clustered Index Scan + Sort | Both queries read the **whole table** (11,851 pages each). |
| 2-category | 23,702 | Clustered Index Scan + Sort | A category filter alone changes nothing: with no index, every row must still be checked. |
| 3-index-category | 13,726 | **Index Seek** (COUNT) + Clustered Index Scan + Sort (page) | Index `(Category, Price) INCLUDE (Name)`: the COUNT drops from 11,851 to **1,875** reads. The page query still scans: it needs columns the index does not hold, and ~10,000 key lookups would cost more. |

**Honest status:** this index helps searches **with a category**. The load test above searches `q=<word>` with **no category**, and `Contains` becomes `LIKE %word%`, which no normal index can seek. So the load-test numbers are **not fixed yet**. Next: stop counting the whole table on every request, and make the name search able to use an index; then run the same load test for an **after** chart next to the before chart.

## Stack

ASP.NET Core (.NET 10) · EF Core · SQL Server 2022 (Docker) · [k6](https://grafana.com/docs/k6/latest/) load tests

## Run it

```powershell
cd flash-sale-shop
$env:MSSQL_SA_PASSWORD = "<your local password>"   # 8+ chars: upper, lower, digit, symbol
docker compose up -d
docker compose exec db /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$env:MSSQL_SA_PASSWORD" -C -i /scripts/seed.sql
$env:ConnectionStrings__Default = "Server=localhost,1433;Database=FlashSale;User Id=sa;Password=$env:MSSQL_SA_PASSWORD;TrustServerCertificate=True"
dotnet run --project src/FlashSale.Api
```

Load test (new terminal; 1, 10 and 50 users, 30 s each), then the chart:

```powershell
cd flash-sale-shop
foreach ($v in 1, 10, 50) { docker run --rm -e BASE_URL=http://host.docker.internal:5044 -e VUS=$v -v "${PWD}/loadtest:/scripts" grafana/k6:1.3.0 run -q /scripts/search.js }
node loadtest/chart.js before
```
