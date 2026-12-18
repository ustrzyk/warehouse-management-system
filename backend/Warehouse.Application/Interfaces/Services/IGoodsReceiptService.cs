
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.GoodsReceipts;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje do obsługi przyjęć towaru.
public interface IGoodsReceiptService
{
    // Pobieram stronę wyników dla przyjęć towaru.
    Task<PagedResult<GoodsReceiptDto>> GetPageAsync(
        GoodsReceiptListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<GoodsReceiptDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Tworzę nowy wpis dotyczący przyjęć towaru.
    Task<GoodsReceiptDto> CreateAsync(
        CreateGoodsReceiptRequest request,
        CancellationToken cancellationToken);

    // Pobieram pozycję.
    Task<IReadOnlyList<GoodsReceiptItemDto>?> GetItemsAsync(
        int receiptId,
        CancellationToken cancellationToken);

    // Tworzę pozycję.
    Task<GoodsReceiptItemDto?> AddItemAsync(
        int receiptId,
        AddGoodsReceiptItemRequest request,
        CancellationToken cancellationToken);

    // Przetwarzam dane dotyczące przyjęć towaru.
    Task<GoodsReceiptDto?> ConfirmAsync(
        int id,
        string performedByUserId,
        CancellationToken cancellationToken);

}
