USE FlashSale;
GO
CREATE INDEX IX_Products_Category_Price
    ON dbo.Products (Category, Price)
    INCLUDE (Name);
GO