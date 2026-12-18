
using Warehouse.Application.DTOs.Products;
using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IProductRepository
{
    // Pobieram dane.
    Task<(IReadOnlyList<Product> Items, int TotalCount)>
        GetPageAsync(
            ProductListQuery query,
            CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<Product?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<Product?> GetTrackedByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Obsługuję dane.
    Task<bool> CodeExistsAsync(
        string code,
        int? excludeId,
        CancellationToken cancellationToken);

    // Obsługuję kategorię.
    Task<bool> CategoryIsActiveAsync(
        int categoryId,
        CancellationToken cancellationToken);

    // Obsługuję jednostkę miary.
    Task<bool> UnitIsActiveAsync(
        int unitId,
        CancellationToken cancellationToken);

    // Tworzę dane.
    Task AddAsync(
        Product product,
        CancellationToken cancellationToken);

    // Zapisuję dane.
    Task SaveChangesAsync(
        CancellationToken cancellationToken);
}
