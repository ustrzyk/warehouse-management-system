
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.WarehouseOrders;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IWarehouseOrderService
{
    // Pobieram dane.
    Task<PagedResult<WarehouseOrderDto>> GetPageAsync(
        WarehouseOrderListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<WarehouseOrderDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Tworzę dane.
    Task<WarehouseOrderDto> CreateAsync(
        CreateWarehouseOrderRequest request,
        CancellationToken cancellationToken);

    // Pobieram pozycję.
    Task<IReadOnlyList<WarehouseOrderItemDto>?> GetItemsAsync(
        int orderId,
        CancellationToken cancellationToken);

    // Tworzę pozycję.
    Task<WarehouseOrderItemDto?> AddItemAsync(
        int orderId,
        AddWarehouseOrderItemRequest request,
        CancellationToken cancellationToken);

    // Obsługuję dane.
    Task<WarehouseOrderDto?> ReleaseAsync(
        int id,
        CancellationToken cancellationToken);

    // Obsługuję dane.
    Task<WarehouseOrderDto?> CompleteAsync(
        int id,
        CancellationToken cancellationToken);


}
