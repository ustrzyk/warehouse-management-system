
using Warehouse.Application.DTOs.Warehouses;
using WarehouseEntity = global::Warehouse.Domain.Entities.Warehouse;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje do obsługi magazynów.
public interface IWarehouseRepository
{
    // Pobieram stronę wyników dla magazynów.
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

    // Przetwarzam dane dotyczące magazynów.
    Task<bool> CodeExistsAsync(
        string code,
        int? excludeId,
        CancellationToken cancellationToken);

    // Sprawdzam warunki dla: palety.
    Task<bool> HasLocatedLogisticUnitsAsync(
        int warehouseId,
        CancellationToken cancellationToken);

    // Dodaję nowy wpis do zapisu.
    Task AddAsync(
        WarehouseEntity warehouse,
        CancellationToken cancellationToken);

    // Zapisuję zmiany w bazie danych.
    Task SaveChangesAsync(
        CancellationToken cancellationToken);
}
