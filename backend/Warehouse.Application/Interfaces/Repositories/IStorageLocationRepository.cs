
using Warehouse.Application.DTOs.StorageLocations;
using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IStorageLocationRepository
{
    // Pobieram dane.
    Task<(IReadOnlyList<StorageLocation> Items, int TotalCount)>
        GetPageAsync(
            StorageLocationListQuery query,
            CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<StorageLocation?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<StorageLocation?> GetTrackedByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Obsługuję magazyn.
    Task<bool> ZoneAndWarehouseAreActiveAsync(
        int warehouseZoneId,
        CancellationToken cancellationToken);

    // Obsługuję dane.
    Task<bool> CodeExistsAsync(
        int warehouseZoneId,
        string code,
        int? excludeId,
        CancellationToken cancellationToken);

    // Sprawdzam warunki dla: palety.
    Task<bool> HasAssignedLogisticUnitsAsync(
        int storageLocationId,
        CancellationToken cancellationToken);

    // Tworzę dane.
    Task AddAsync(
        StorageLocation location,
        CancellationToken cancellationToken);

    // Zapisuję dane.
    Task SaveChangesAsync(
        CancellationToken cancellationToken);
}
