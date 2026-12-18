
using Warehouse.Application.DTOs.LogisticUnits;
using Warehouse.Domain.Entities;
using Warehouse.Application.DTOs.LogisticUnitMovements;
using Warehouse.Application.DTOs.LogisticUnitEvents;


namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje potrzebne do obsługi obsługi palet.
public interface ILogisticUnitRepository
{
    // Pobieram dane.
    Task<(IReadOnlyList<LogisticUnit> Items, int TotalCount)>
        GetPageAsync(
            LogisticUnitListQuery query,
            CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<LogisticUnit?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Pobieram przyjęcie towaru.
    Task<IReadOnlyDictionary<int, int>>
        GetGoodsReceiptPalletWarehouseIdsAsync(
            IReadOnlyCollection<int> palletIds,
            CancellationToken cancellationToken);

    // Obsługuję dane.
    Task<bool> CodeExistsAsync(
        string code,
        CancellationToken cancellationToken);

    // Tworzę dane.
    Task AddAsync(
        LogisticUnit unit,
        CancellationToken cancellationToken);

    // Zapisuję dane.
    Task SaveChangesAsync(
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<LogisticUnit?> GetTrackedByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Obsługuję lokalizację.
    Task<bool> LocationIsActiveAsync(
        int storageLocationId,
        CancellationToken cancellationToken);

    // Sprawdzam warunki dla: pozycję.
    Task<bool> HasItemsAsync(
        int logisticUnitId,
        CancellationToken cancellationToken);


    // Pobieram dane.
    Task<StorageLocation?> GetValidMoveDestinationAsync(
        int fromStorageLocationId,
        int toStorageLocationId,
        CancellationToken cancellationToken);

    // Tworzę dane.
    Task AddMovementAsync(
        LogisticUnitMovement movement,
        CancellationToken cancellationToken);

    // Pobieram dane.
    Task<(IReadOnlyList<LogisticUnitMovement> Items, int TotalCount)>
        GetMovementsPageAsync(
            int logisticUnitId,
            LogisticUnitMovementListQuery query,
            CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<LogisticUnitMovement?> GetMovementByIdAsync(
        int logisticUnitId,
        int movementId,
        CancellationToken cancellationToken);

    // Pobieram lokalizację.
    Task<StorageLocation?> GetAllowedStoreLocationAsync(
        int logisticUnitId,
        int storageLocationId,
        CancellationToken cancellationToken);

    // Pobieram raport.
    Task<(
        IReadOnlyList<LogisticUnitMovementReportItemDto> Items,
        int TotalCount)>
        GetMovementReportPageAsync(
            LogisticUnitMovementReportQuery query,
            CancellationToken cancellationToken);

    // Pobieram dane.
    Task<(
        IReadOnlyList<LogisticUnitEventDto> Items,
        int TotalCount)>
        GetEventsPageAsync(
            int logisticUnitId,
            LogisticUnitEventListQuery query,
            CancellationToken cancellationToken);

    // Pobieram raport.
    Task<(
        IReadOnlyList<LogisticUnitEventDto> Items,
        int TotalCount)>
        GetEventReportPageAsync(
            LogisticUnitEventReportQuery query,
            CancellationToken cancellationToken);
}
