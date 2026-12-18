
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.WarehouseZones;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje do obsługi stref magazynowych.
public interface IWarehouseZoneService
{
    // Pobieram stronę wyników dla stref magazynowych.
    Task<PagedResult<WarehouseZoneDto>> GetPageAsync(
        WarehouseZoneListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<WarehouseZoneDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Tworzę nowy wpis dotyczący stref magazynowych.
    Task<WarehouseZoneDto> CreateAsync(
        CreateWarehouseZoneRequest request,
        CancellationToken cancellationToken);

    // Aktualizuję dane.
    Task<WarehouseZoneDto?> UpdateAsync(
        int id,
        UpdateWarehouseZoneRequest request,
        CancellationToken cancellationToken);

    // Przetwarzam dane dotyczące stref magazynowych.
    Task<bool> DeactivateAsync(
        int id,
        CancellationToken cancellationToken);
}
