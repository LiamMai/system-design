# system-design

System design labs, each one a small real project with load tests and numbers:
**reproduce the problem → learn the fixes → build one → measure again.**

| Project | What it is | Topics |
|---|---|---|
| [flash-sale-shop](flash-sale-shop/) | E-commerce API that must survive flash sales (huge traffic for a short time). ASP.NET Core (.NET 10), EF Core, SQL Server, k6 | slow query → race conditions → Redis cache → load balancing → RabbitMQ → Kafka → microservices |

## Latest result

Flash-sale-shop, topic 1 (slow query), **before the fix**:

![Product search response time vs users at once, before the fix](flash-sale-shop/docs/img/topic1-before.svg)

Details: [flash-sale-shop/docs/01-slow-query.md](flash-sale-shop/docs/01-slow-query.md)
