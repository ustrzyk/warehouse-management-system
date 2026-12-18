
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Shipments;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje do obsługi wysyłek.
public interface IShipmentService
{
    // Pobieram stronę wyników dla wysyłek.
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

    // Tworzę nowy wpis dotyczący wysyłek.
    Task<ShipmentDto> CreateAsync(
        CreateShipmentRequest request,
        string performedByUserId,
        CancellationToken cancellationToken);

    // Przetwarzam dane dotyczące wysyłek.
    Task<ShipmentDto?> DispatchAsync(
        int id,
        string performedByUserId,
        CancellationToken cancellationToken);
}
