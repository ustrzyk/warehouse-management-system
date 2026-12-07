
using Warehouse.Application.DTOs.LogisticUnits;
using Warehouse.Domain.Entities;
using Warehouse.Application.DTOs.LogisticUnitMovements;
using Warehouse.Application.DTOs.LogisticUnitEvents;


namespace Warehouse.Application.Interfaces.Repositories;

public interface ILogisticUnitRepository
{
    Task<(IReadOnlyList<LogisticUnit> Items, int TotalCount)>
        GetPageAsync(
            LogisticUnitListQuery query,
            CancellationToken cancellationToken);

    Task<LogisticUnit?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    Task<IReadOnlyDictionary<int, int>>
        GetGoodsReceiptPalletWarehouseIdsAsync(
            IReadOnlyCollection<int> palletIds,
            CancellationToken cancellationToken);

    Task<bool> CodeExistsAsync(
        string code,
        CancellationToken cancellationToken);

    Task AddAsync(
        LogisticUnit unit,
        CancellationToken cancellationToken);

    Task SaveChangesAsync(
        CancellationToken cancellationToken);

    Task<LogisticUnit?> GetTrackedByIdAsync(
        int id,
        CancellationToken cancellationToken);

    Task<bool> LocationIsActiveAsync(
        int storageLocationId,
        CancellationToken cancellationToken);

    Task<bool> HasItemsAsync(
        int logisticUnitId,
        CancellationToken cancellationToken);


    Task<StorageLocation?> GetValidMoveDestinationAsync(
        int fromStorageLocationId,
        int toStorageLocationId,
        CancellationToken cancellationToken);

    Task AddMovementAsync(
        LogisticUnitMovement movement,
        CancellationToken cancellationToken);

    Task<(IReadOnlyList<LogisticUnitMovement> Items, int TotalCount)>
        GetMovementsPageAsync(
            int logisticUnitId,
            LogisticUnitMovementListQuery query,
            CancellationToken cancellationToken);

    Task<LogisticUnitMovement?> GetMovementByIdAsync(
        int logisticUnitId,
        int movementId,
        CancellationToken cancellationToken);

    Task<StorageLocation?> GetAllowedStoreLocationAsync(
        int logisticUnitId,
        int storageLocationId,
        CancellationToken cancellationToken);

    Task<(
        IReadOnlyList<LogisticUnitMovementReportItemDto> Items,
        int TotalCount)>
        GetMovementReportPageAsync(
            LogisticUnitMovementReportQuery query,
            CancellationToken cancellationToken);

    Task<(
        IReadOnlyList<LogisticUnitEventDto> Items,
        int TotalCount)>
        GetEventsPageAsync(
            int logisticUnitId,
            LogisticUnitEventListQuery query,
            CancellationToken cancellationToken);

    Task<(
        IReadOnlyList<LogisticUnitEventDto> Items,
        int TotalCount)>
        GetEventReportPageAsync(
            LogisticUnitEventReportQuery query,
            CancellationToken cancellationToken);
}
