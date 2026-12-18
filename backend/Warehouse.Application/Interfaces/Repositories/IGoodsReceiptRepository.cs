
using Warehouse.Application.DTOs.GoodsReceipts;
using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje do obsługi przyjęć towaru.
public interface IGoodsReceiptRepository
{
    // Pobieram stronę wyników dla przyjęć towaru.
    Task<(IReadOnlyList<GoodsReceipt> Items, int TotalCount)>
        GetPageAsync(
            GoodsReceiptListQuery query,
            CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<GoodsReceipt?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Obsługuję magazyn.
    Task<bool> WarehouseIsActiveAsync(
        int warehouseId,
        CancellationToken cancellationToken);

    // Przetwarzam dane dotyczące przyjęć towaru.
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
        int receiptId,
        int productId,
        int? batchId,
        CancellationToken cancellationToken);

    // Pobieram pozycję.
    Task<IReadOnlyList<GoodsReceiptItem>> GetItemsAsync(
        int receiptId,
        CancellationToken cancellationToken);

    // Pobieram pozycję.
    Task<GoodsReceiptItem?> GetItemByIdAsync(
        int receiptId,
        int itemId,
        CancellationToken cancellationToken);

    // Dodaję nowy wpis do zapisu.
    Task AddAsync(
        GoodsReceipt receipt,
        CancellationToken cancellationToken);

    // Tworzę pozycję.
    Task AddItemAsync(
        GoodsReceiptItem item,
        CancellationToken cancellationToken);

    // Zapisuję zmiany w bazie danych.
    Task SaveChangesAsync(
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<GoodsReceipt?> GetTrackedByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Pobieram pozycję.
    Task<GoodsReceipt?> GetTrackedWithItemsAsync(
        int id,
        CancellationToken cancellationToken);

    // Tworzę paletę.
    Task AddLogisticUnitAsync(
        LogisticUnit unit,
        CancellationToken cancellationToken);

}
