
using Warehouse.Application.DTOs.WarehouseOrders;
using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje do obsługi zamówień magazynowych.
public interface IWarehouseOrderRepository
{
    // Pobieram stronę wyników dla zamówień magazynowych.
    Task<(IReadOnlyList<WarehouseOrder> Items, int TotalCount)>
        GetPageAsync(
            WarehouseOrderListQuery query,
            CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<WarehouseOrder?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<WarehouseOrder?> GetTrackedByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Obsługuję magazyn.
    Task<bool> WarehouseIsActiveAsync(
        int warehouseId,
        CancellationToken cancellationToken);

    // Przetwarzam dane dotyczące zamówień magazynowych.
    Task<bool> NumberExistsAsync(
        string number,
        CancellationToken cancellationToken);

    // Obsługuję produkt.
    Task<bool> ProductIsActiveAsync(
        int productId,
        CancellationToken cancellationToken);

    // Obsługuję partię.
    Task<bool> BatchIsActiveForProductAsync(
        int batchId,
        int productId,
        CancellationToken cancellationToken);

    // Obsługuję pozycję.
    Task<bool> ItemExistsAsync(
        int orderId,
        int productId,
        int? batchId,
        CancellationToken cancellationToken);

    // Pobieram pozycję.
    Task<IReadOnlyList<WarehouseOrderItem>> GetItemsAsync(
        int orderId,
        CancellationToken cancellationToken);

    // Pobieram pozycję.
    Task<WarehouseOrderItem?> GetItemByIdAsync(
        int orderId,
        int itemId,
        CancellationToken cancellationToken);

    // Dodaję nowy wpis do zapisu.
    Task AddAsync(
        WarehouseOrder order,
        CancellationToken cancellationToken);

    // Tworzę pozycję.
    Task AddItemAsync(
        WarehouseOrderItem item,
        CancellationToken cancellationToken);

    // Zapisuję zmiany w bazie danych.
    Task SaveChangesAsync(
        CancellationToken cancellationToken);

    // Pobieram pozycję.
    Task<WarehouseOrder?> GetTrackedWithItemsAsync(
        int id,
        CancellationToken cancellationToken);

    // Pobieram stan magazynowy.
    Task<IReadOnlyList<WarehouseStockBalance>> GetAvailableStockAsync(
        int warehouseId,
        IReadOnlyCollection<int> productIds,
        CancellationToken cancellationToken);

    // Obsługuję magazyn.
    Task<T> ExecuteWithWarehouseReleaseLockAsync<T>(
        int warehouseId,
        Func<CancellationToken, Task<T>> operation,
        CancellationToken cancellationToken);

    // Pobieram stan magazynowy.
    Task<IReadOnlyList<WarehouseStockBalance>>
        GetOutstandingReleasedStockAsync(
            int warehouseId,
            IReadOnlyCollection<int> productIds,
            CancellationToken cancellationToken);

    // Pobieram pozycję.
    Task<IReadOnlyList<WarehouseOrderItemProgress>>
        GetItemProgressAsync(
            int orderId,
            CancellationToken cancellationToken);

    // Pobieram dane dotyczące zamówień magazynowych.
    Task<DateTime?> GetLastPickedAtUtcAsync(
        int orderId,
        CancellationToken cancellationToken);


}
