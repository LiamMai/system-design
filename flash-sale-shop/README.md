# flash-sale-shop

An e-commerce API built to survive **flash sales**: huge traffic for a short time.
Each topic is a system design lab with real numbers:

**reproduce the problem → learn the fixes → build one → measure again.**

## Topics

| # | Topic | Problem | Status |
|---|---|---|---|
| 1 | [Slow query](docs/01-slow-query.md) | Product search over 1,000,000 products | 🔴 problem measured, fix next |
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
