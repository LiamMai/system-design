-- Lab topic 1 (slow query): ~1,000,000 products, NO index except the primary key.
-- Set-based insert (one statement), so it runs in seconds, not hours.
IF DB_ID('FlashSale') IS NULL CREATE DATABASE FlashSale;
GO
USE FlashSale;
GO
DROP TABLE IF EXISTS dbo.Products;
CREATE TABLE dbo.Products (
    Id        INT IDENTITY(1,1) PRIMARY KEY,
    Name      NVARCHAR(200) NOT NULL,
    Category  NVARCHAR(50)  NOT NULL,
    Price     DECIMAL(10,2) NOT NULL,
    Stock     INT           NOT NULL,
    CreatedAt DATETIME2     NOT NULL
);
GO
WITH n AS (
    SELECT TOP (1000000) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS i
    FROM sys.all_objects a CROSS JOIN sys.all_objects b
)
INSERT INTO dbo.Products (Name, Category, Price, Stock, CreatedAt)
SELECT
    CONCAT(CHOOSE(i % 8 + 1, N'Wireless', N'Smart', N'Classic', N'Pro', N'Mini', N'Ultra', N'Eco', N'Sport'), N' ',
           CHOOSE(i % 10 + 1, N'Headphones', N'Watch', N'Backpack', N'Keyboard', N'Lamp', N'Bottle', N'Shoes', N'Camera', N'Speaker', N'Jacket'),
           N' #', i),
    CHOOSE(i % 6 + 1, N'Electronics', N'Fashion', N'Home', N'Sports', N'Books', N'Beauty'),
    CAST((i * 7919) % 50000 / 100.0 + 1 AS DECIMAL(10,2)),
    (i * 31) % 500,
    DATEADD(MINUTE, -(i % 525600), SYSUTCDATETIME())
FROM n;
GO
SELECT COUNT(*) AS ProductCount FROM dbo.Products;
