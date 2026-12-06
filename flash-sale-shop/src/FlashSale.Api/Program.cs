using System.Diagnostics;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// Connection string comes from the environment (ConnectionStrings__Default), never from a file in the repo.
builder.Services.AddDbContext<ShopDbContext>(options =>
{
    options.UseSqlServer(builder.Configuration.GetConnectionString("Default"));
    // Lesson 2: show the parameter values (e.g. '%Camera%') in the SQL log. Local lab only.
    if (builder.Environment.IsDevelopment()) options.EnableSensitiveDataLogging();
});

// Readable JSON in the browser and curl: one field per line.
builder.Services.ConfigureHttpJsonOptions(options => options.SerializerOptions.WriteIndented = true);

var app = builder.Build();

const int PageSize = 20;

// Lab topic 1: the slow search. Do not fix it yet: measure it first.
app.MapGet("/products/search", async (string? q, string? category, int? page, ShopDbContext db) =>
{
    var currentPage = ProductSearch.NormalizePage(page);
    var stopwatch = Stopwatch.StartNew();

    var query = ProductSearch.Filter(db, q, category);
    var total = await query.CountAsync();
    var items = await ProductSearch.Page(query, currentPage, PageSize).ToListAsync();

    stopwatch.Stop();
    var totalPages = (total + PageSize - 1) / PageSize;
    return Results.Ok(new SearchResult(total, currentPage, PageSize, totalPages, stopwatch.ElapsedMilliseconds, items));
});

// Lesson 2: the SQL EF Core would send for the page query, without running it.
app.MapGet("/products/search/sql", (string? q, string? category, int? page, ShopDbContext db) =>
{
    var currentPage = ProductSearch.NormalizePage(page);
    var pageSql = ProductSearch.Page(ProductSearch.Filter(db, q, category), currentPage, PageSize).ToQueryString();
    return Results.Text(
        "-- Page query: built by ToQueryString(), NOT run.\n" +
        "-- The COUNT query is not here: CountAsync() runs at once. Call /products/search and read the API log.\n\n" +
        pageSql + "\n");
});

app.Run();

/// <summary>One place for the search query, so /search and /search/sql always build the same SQL.</summary>
public static class ProductSearch
{
    public static int NormalizePage(int? page) => page is null or < 1 ? 1 : page.Value;

    public static IQueryable<Product> Filter(ShopDbContext db, string? q, string? category)
    {
        var query = db.Products.AsQueryable();
        if (!string.IsNullOrWhiteSpace(q)) query = query.Where(p => p.Name.Contains(q));
        if (!string.IsNullOrWhiteSpace(category)) query = query.Where(p => p.Category == category);
        return query;
    }

    public static IQueryable<Product> Page(IQueryable<Product> query, int page, int pageSize) =>
        query.OrderBy(p => p.Price)
            .ThenBy(p => p.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize);
}

public sealed class Product
{
    public int Id { get; init; }
    public required string Name { get; init; }
    public required string Category { get; init; }
    public decimal Price { get; init; }
    public int Stock { get; set; }
    public DateTime CreatedAt { get; init; }
}

public sealed record SearchResult(int Total, int Page, int PageSize, int TotalPages, long ElapsedMs, IReadOnlyList<Product> Items);

public sealed class ShopDbContext(DbContextOptions<ShopDbContext> options) : DbContext(options)
{
    public DbSet<Product> Products => Set<Product>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Product>(e =>
        {
            e.ToTable("Products");
            e.Property(p => p.Name).HasMaxLength(200);
            e.Property(p => p.Category).HasMaxLength(50);
            e.Property(p => p.Price).HasPrecision(10, 2);
            e.HasIndex(p => new { p.Category, p.Price })
            .IncludeProperties(p => p.Name)
            .HasDatabaseName("IX_Products_Category_Price");
        });
    }
}
