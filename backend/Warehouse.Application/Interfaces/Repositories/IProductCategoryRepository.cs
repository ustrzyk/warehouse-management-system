
using Warehouse.Application.DTOs.ProductCategories;
using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje do obsługi kategorii produktów.
public interface IProductCategoryRepository
{
    // Pobieram stronę wyników dla kategorii produktów.
    Task<(IReadOnlyList<ProductCategory> Items, int TotalCount)>
        GetPageAsync(
            ProductCategoryListQuery query,
            CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<ProductCategory?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<ProductCategory?> GetTrackedByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Przetwarzam dane dotyczące kategorii produktów.
    Task<bool> CodeExistsAsync(
        string code,
        int? excludeId,
        CancellationToken cancellationToken);

    // Dodaję nowy wpis do zapisu.
    Task AddAsync(
        ProductCategory category,
        CancellationToken cancellationToken);

    // Zapisuję zmiany w bazie danych.
    Task SaveChangesAsync(
        CancellationToken cancellationToken);
}
