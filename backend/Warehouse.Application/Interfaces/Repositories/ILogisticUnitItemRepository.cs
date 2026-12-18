
using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje potrzebne do obsługi obsługi palet.
public interface ILogisticUnitItemRepository
{
    // Pobieram paletę.
    Task<LogisticUnit?> GetLogisticUnitAsync(
        int logisticUnitId,
        CancellationToken cancellationToken);

    // Pobieram pozycję.
    Task<IReadOnlyList<LogisticUnitItem>> GetItemsAsync(
        int logisticUnitId,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<LogisticUnitItem?> GetByIdAsync(
        int logisticUnitId,
        int itemId,
        CancellationToken cancellationToken);

    // Obsługuję produkt.
    Task<bool> ProductIsActiveAsync(
        int productId,
        CancellationToken cancellationToken);

    // Obsługuję partię.
    Task<bool> BatchIsActiveForProductAsync(
        int productBatchId,
        int productId,
        CancellationToken cancellationToken);

    // Obsługuję pozycję.
    Task<bool> ItemExistsAsync(
        int logisticUnitId,
        int productId,
        int? productBatchId,
        CancellationToken cancellationToken);

    // Tworzę dane.
    Task AddAsync(
        LogisticUnitItem item,
        CancellationToken cancellationToken);

    // Zapisuję dane.
    Task SaveChangesAsync(
        CancellationToken cancellationToken);

    // Sprawdzam warunki dla: przyjęcie towaru.
    Task<bool> IsGeneratedByGoodsReceiptAsync(
        int logisticUnitId,
        CancellationToken cancellationToken);

}
