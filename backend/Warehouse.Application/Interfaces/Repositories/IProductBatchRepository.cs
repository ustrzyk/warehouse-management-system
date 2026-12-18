
using Warehouse.Application.DTOs.ProductBatches;
using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje do obsługi partii produktów.
public interface IProductBatchRepository
{
    // Pobieram stronę wyników dla partii produktów.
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

    // Dodaję nowy wpis do zapisu.
    Task AddAsync(
        ProductBatch batch,
        CancellationToken cancellationToken);

    // Zapisuję zmiany w bazie danych.
    Task SaveChangesAsync(
        CancellationToken cancellationToken);
}
