
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Shipments;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IShipmentService
{
    // Pobieram dane.
    Task<PagedResult<ShipmentDto>> GetPageAsync(
        ShipmentListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<ShipmentDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Pobieram zamówienie.
    Task<ShipmentDto?> GetByOrderIdAsync(
        int orderId,
        CancellationToken cancellationToken);

    // Tworzę dane.
    Task<ShipmentDto> CreateAsync(
        CreateShipmentRequest request,
        string performedByUserId,
        CancellationToken cancellationToken);

    // Obsługuję dane.
    Task<ShipmentDto?> DispatchAsync(
        int id,
        string performedByUserId,
        CancellationToken cancellationToken);
}
