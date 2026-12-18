using Warehouse.Application.DTOs.Picking;
using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje potrzebne do obsługi kompletacji zamówień.
public interface IPickingRepository
{
    // Obsługuję zamówienie.
    Task<bool> OrderExistsAsync(
        int orderId,
        CancellationToken cancellationToken);

    // Pobieram dane.
    Task<PickingOperation?> GetByRequestIdAsync(
        Guid requestId,
        CancellationToken cancellationToken);

    // Pobieram zamówienie.
    Task<WarehouseOrderItem?> GetTrackedOrderItemAsync(
        int orderId,
        int orderItemId,
        CancellationToken cancellationToken);

    // Pobieram pozycję.
    Task<LogisticUnitItem?> GetTrackedPalletItemAsync(
        int logisticUnitItemId,
        CancellationToken cancellationToken);

    // Pobieram dane.
    Task<decimal> GetPickedQuantityAsync(
        int orderItemId,
        CancellationToken cancellationToken);

    // Tworzę dane.
    Task AddAsync(
        PickingOperation operation,
        CancellationToken cancellationToken);

    // Zapisuję dane.
    Task SaveChangesAsync(
        CancellationToken cancellationToken);

    // Pobieram dane.
    Task<(
        IReadOnlyList<PickingOperation> Items,
        int TotalCount)>
        GetPageAsync(
            int orderId,
            PickingListQuery query,
            CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<PickingOperation?> GetByIdAsync(
        int orderId,
        int pickingId,
        CancellationToken cancellationToken);

    // Pobieram raport.
    Task<(
        IReadOnlyList<PickingReportItemDto> Items,
        int TotalCount)>
        GetReportPageAsync(
            PickingReportQuery query,
            CancellationToken cancellationToken);

    // Pobieram raport.
    Task<(
        IReadOnlyList<PickingWorkerReportItemDto> Items,
        int TotalCount)>
        GetWorkerReportPageAsync(
            PickingWorkerReportQuery query,
            CancellationToken cancellationToken);
}
