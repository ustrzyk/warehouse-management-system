
using Warehouse.Application.DTOs.StorageLocations;
using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje do obsługi lokalizacji składowania.
public interface IStorageLocationRepository
{
    // Pobieram stronę wyników dla lokalizacji składowania.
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

    // Przetwarzam dane dotyczące lokalizacji składowania.
    Task<bool> CodeExistsAsync(
        int warehouseZoneId,
        string code,
        int? excludeId,
        CancellationToken cancellationToken);

    // Sprawdzam warunki dla: palety.
    Task<bool> HasAssignedLogisticUnitsAsync(
        int storageLocationId,
        CancellationToken cancellationToken);

    // Dodaję nowy wpis do zapisu.
    Task AddAsync(
        StorageLocation location,
        CancellationToken cancellationToken);

    // Zapisuję zmiany w bazie danych.
    Task SaveChangesAsync(
        CancellationToken cancellationToken);
}
