
using Warehouse.Application.DTOs.WarehouseZones;
using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje do obsługi stref magazynowych.
public interface IWarehouseZoneRepository
{
    // Pobieram stronę wyników dla stref magazynowych.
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

    // Przetwarzam dane dotyczące stref magazynowych.
    Task<bool> CodeExistsAsync(
        int warehouseId,
        string code,
        int? excludeId,
        CancellationToken cancellationToken);

    // Sprawdzam warunki dla: palety.
    Task<bool> HasLocatedLogisticUnitsAsync(
        int zoneId,
        CancellationToken cancellationToken);

    // Dodaję nowy wpis do zapisu.
    Task AddAsync(
        WarehouseZone zone,
        CancellationToken cancellationToken);

    // Zapisuję zmiany w bazie danych.
    Task SaveChangesAsync(
        CancellationToken cancellationToken);
}
