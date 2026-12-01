# flash-sale-shop

System design labs: an e-commerce shop with flash sales. Each topic: reproduce the problem -> learn -> build the fix -> measure again. Write-ups in `docs/`.

## Run (local)

```bash
export MSSQL_SA_PASSWORD=...        # your own local password (8+ chars, upper + lower + digit + symbol)
docker compose up -d
docker compose exec db /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C -i /scripts/seed.sql
export ConnectionStrings__Default="Server=localhost,1433;Database=FlashSale;User Id=sa;Password=$MSSQL_SA_PASSWORD;TrustServerCertificate=True"
dotnet run --project src/FlashSale.Api
```
