
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Warehouses;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IWarehouseService
{
    // Pobieram dane.
    Task<PagedResult<WarehouseDto>> GetPageAsync(
        WarehouseListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<WarehouseDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Tworzę dane.
    Task<WarehouseDto> CreateAsync(
        CreateWarehouseRequest request,
        CancellationToken cancellationToken);

    // Aktualizuję dane.
    Task<WarehouseDto?> UpdateAsync(
        int id,
        UpdateWarehouseRequest request,
        CancellationToken cancellationToken);

    // Obsługuję dane.
    Task<bool> DeactivateAsync(
        int id,
        CancellationToken cancellationToken);
}
