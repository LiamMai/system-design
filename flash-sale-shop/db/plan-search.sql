-- Lesson 2: run the 2 queries the search endpoint sends, and show HOW SQL Server runs them.
-- Copy the SQL from GET /products/search/sql (or the API console log) if EF Core changes it.
-- Run (from flash-sale-shop): see docs/01-step2-read-the-sql.md
USE FlashSale;
SET NOCOUNT ON;

-- >>> Change one thing here (step 3 of the README) <<<
DECLARE @q        NVARCHAR(200) = N'%Camera%';
DECLARE @category NVARCHAR(50)  = NULL;        -- try N'Electronics'
DECLARE @skip     INT           = 9980;        -- page 500: (500 - 1) * 20
DECLARE @take     INT           = 20;

CHECKPOINT; DBCC DROPCLEANBUFFERS WITH NO_INFOMSGS;  -- try to start from a cold cache (needs sysadmin)

SET STATISTICS IO ON;      -- "logical reads" = 8 KB pages read
SET STATISTICS TIME ON;    -- CPU + elapsed ms
SET STATISTICS PROFILE ON; -- the plan that actually ran (Scan? Seek? Sort?)

PRINT '=== QUERY 1: COUNT ===';
SELECT COUNT(*)
FROM [Products] AS [p]
WHERE [p].[Name] LIKE @q ESCAPE N'\'
  AND (@category IS NULL OR [p].[Category] = @category)
OPTION (RECOMPILE);

PRINT '=== QUERY 2: PAGE ===';
SELECT [p].[Id], [p].[Category], [p].[CreatedAt], [p].[Name], [p].[Price], [p].[Stock]
FROM [Products] AS [p]
WHERE [p].[Name] LIKE @q ESCAPE N'\'
  AND (@category IS NULL OR [p].[Category] = @category)
ORDER BY [p].[Price], [p].[Id]
OFFSET @skip ROWS FETCH NEXT @take ROWS ONLY
OPTION (RECOMPILE);

SET STATISTICS PROFILE OFF;
SET STATISTICS TIME OFF;
SET STATISTICS IO OFF;
