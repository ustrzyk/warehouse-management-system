
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.WarehouseZones;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IWarehouseZoneService
{
    // Pobieram dane.
    Task<PagedResult<WarehouseZoneDto>> GetPageAsync(
        WarehouseZoneListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<WarehouseZoneDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Tworzę dane.
    Task<WarehouseZoneDto> CreateAsync(
        CreateWarehouseZoneRequest request,
        CancellationToken cancellationToken);

    // Aktualizuję dane.
    Task<WarehouseZoneDto?> UpdateAsync(
        int id,
        UpdateWarehouseZoneRequest request,
        CancellationToken cancellationToken);

    // Obsługuję dane.
    Task<bool> DeactivateAsync(
        int id,
        CancellationToken cancellationToken);
}
