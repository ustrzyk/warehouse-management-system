
using Warehouse.Application.DTOs.ProductCategories;
using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IProductCategoryRepository
{
    // Pobieram dane.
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

    // Obsługuję dane.
    Task<bool> CodeExistsAsync(
        string code,
        int? excludeId,
        CancellationToken cancellationToken);

    // Tworzę dane.
    Task AddAsync(
        ProductCategory category,
        CancellationToken cancellationToken);

    // Zapisuję dane.
    Task SaveChangesAsync(
        CancellationToken cancellationToken);
}
