
using Warehouse.Application.DTOs.WarehouseZones;
using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IWarehouseZoneRepository
{
    // Pobieram dane.
    Task<(IReadOnlyList<WarehouseZone> Items, int TotalCount)>
        GetPageAsync(
            WarehouseZoneListQuery query,
            CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<WarehouseZone?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<WarehouseZone?> GetTrackedByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Obsługuję magazyn.
    Task<bool> WarehouseIsActiveAsync(
        int warehouseId,
        CancellationToken cancellationToken);

    // Obsługuję dane.
    Task<bool> CodeExistsAsync(
        int warehouseId,
        string code,
        int? excludeId,
        CancellationToken cancellationToken);

    // Sprawdzam warunki dla: palety.
    Task<bool> HasLocatedLogisticUnitsAsync(
        int zoneId,
        CancellationToken cancellationToken);

    // Tworzę dane.
    Task AddAsync(
        WarehouseZone zone,
        CancellationToken cancellationToken);

    // Zapisuję dane.
    Task SaveChangesAsync(
        CancellationToken cancellationToken);
}
