
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Warehouses;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje do obsługi magazynów.
public interface IWarehouseService
{
    // Pobieram stronę wyników dla magazynów.
    Task<PagedResult<WarehouseDto>> GetPageAsync(
        WarehouseListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<WarehouseDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Tworzę nowy wpis dotyczący magazynów.
    Task<WarehouseDto> CreateAsync(
        CreateWarehouseRequest request,
        CancellationToken cancellationToken);

    // Aktualizuję dane.
    Task<WarehouseDto?> UpdateAsync(
        int id,
        UpdateWarehouseRequest request,
        CancellationToken cancellationToken);

    // Przetwarzam dane dotyczące magazynów.
    Task<bool> DeactivateAsync(
        int id,
        CancellationToken cancellationToken);
}
