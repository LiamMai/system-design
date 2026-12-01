using System.Diagnostics;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// Connection string comes from the environment (ConnectionStrings__Default), never from a file in the repo.
builder.Services.AddDbContext<ShopDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("Default")));

var app = builder.Build();

// Lab topic 1: the slow search. Do not fix it yet: measure it first.
app.MapGet("/products/search", async (string? q, string? category, int? page, ShopDbContext db) =>
{
    const int pageSize = 20;
    var currentPage = page is null or < 1 ? 1 : page.Value;
    var stopwatch = Stopwatch.StartNew();

    var query = db.Products.AsQueryable();
    if (!string.IsNullOrWhiteSpace(q)) query = query.Where(p => p.Name.Contains(q));
    if (!string.IsNullOrWhiteSpace(category)) query = query.Where(p => p.Category == category);

    var total = await query.CountAsync();
    var items = await query
        .OrderBy(p => p.Price)
        .Skip((currentPage - 1) * pageSize)
        .Take(pageSize)
        .ToListAsync();

    stopwatch.Stop();
    return Results.Ok(new SearchResult(total, currentPage, stopwatch.ElapsedMilliseconds, items));
});

app.Run();

public sealed class Product
{
    public int Id { get; init; }
    public required string Name { get; init; }
    public required string Category { get; init; }
    public decimal Price { get; init; }
    public int Stock { get; set; }
    public DateTime CreatedAt { get; init; }
}

public sealed record SearchResult(int Total, int Page, long ElapsedMs, IReadOnlyList<Product> Items);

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
        });
    }
}
