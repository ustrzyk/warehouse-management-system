
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Shipments;

namespace Warehouse.Application.Interfaces.Services;

public interface IShipmentService
{
    Task<PagedResult<ShipmentDto>> GetPageAsync(
        ShipmentListQuery query,
        CancellationToken cancellationToken);

    Task<ShipmentDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    Task<ShipmentDto?> GetByOrderIdAsync(
        int orderId,
        CancellationToken cancellationToken);

    Task<ShipmentDto> CreateAsync(
        CreateShipmentRequest request,
        string performedByUserId,
        CancellationToken cancellationToken);

    Task<ShipmentDto?> DispatchAsync(
        int id,
        string performedByUserId,
        CancellationToken cancellationToken);
}
