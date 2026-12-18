
using Warehouse.Application.DTOs.ProductBatches;
using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IProductBatchRepository
{
    // Pobieram dane.
    Task<(IReadOnlyList<ProductBatch> Items, int TotalCount)>
        GetPageAsync(
            ProductBatchListQuery query,
            CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<ProductBatch?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<ProductBatch?> GetTrackedByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Obsługuję produkt.
    Task<bool> ProductIsActiveAsync(
        int productId,
        CancellationToken cancellationToken);

    // Obsługuję partię.
    Task<bool> BatchNumberExistsAsync(
        int productId,
        string batchNumber,
        int? excludeId,
        CancellationToken cancellationToken);

    // Tworzę dane.
    Task AddAsync(
        ProductBatch batch,
        CancellationToken cancellationToken);

    // Zapisuję dane.
    Task SaveChangesAsync(
        CancellationToken cancellationToken);
}
