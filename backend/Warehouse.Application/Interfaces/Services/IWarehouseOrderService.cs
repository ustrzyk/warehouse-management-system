
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.WarehouseOrders;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje do obsługi zamówień magazynowych.
public interface IWarehouseOrderService
{
    // Pobieram stronę wyników dla zamówień magazynowych.
    Task<PagedResult<WarehouseOrderDto>> GetPageAsync(
        WarehouseOrderListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<WarehouseOrderDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Tworzę nowy wpis dotyczący zamówień magazynowych.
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

    // Przetwarzam dane dotyczące zamówień magazynowych.
    Task<WarehouseOrderDto?> ReleaseAsync(
        int id,
        CancellationToken cancellationToken);

    // Przetwarzam dane dotyczące zamówień magazynowych.
    Task<WarehouseOrderDto?> CompleteAsync(
        int id,
        CancellationToken cancellationToken);


}
