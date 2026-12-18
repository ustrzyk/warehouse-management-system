
using Warehouse.Application.DTOs.Warehouses;
using WarehouseEntity = global::Warehouse.Domain.Entities.Warehouse;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IWarehouseRepository
{
    // Pobieram dane.
    Task<(IReadOnlyList<WarehouseEntity> Items, int TotalCount)>
        GetPageAsync(
            WarehouseListQuery query,
            CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<WarehouseEntity?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<WarehouseEntity?> GetTrackedByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Obsługuję dane.
    Task<bool> CodeExistsAsync(
        string code,
        int? excludeId,
        CancellationToken cancellationToken);

    // Sprawdzam warunki dla: palety.
    Task<bool> HasLocatedLogisticUnitsAsync(
        int warehouseId,
        CancellationToken cancellationToken);

    // Tworzę dane.
    Task AddAsync(
        WarehouseEntity warehouse,
        CancellationToken cancellationToken);

    // Zapisuję dane.
    Task SaveChangesAsync(
        CancellationToken cancellationToken);
}
