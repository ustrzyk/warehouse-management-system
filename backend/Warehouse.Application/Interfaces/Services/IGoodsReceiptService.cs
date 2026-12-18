
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.GoodsReceipts;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje potrzebne do obsługi przyjęć towaru.
public interface IGoodsReceiptService
{
    // Pobieram dane.
    Task<PagedResult<GoodsReceiptDto>> GetPageAsync(
        GoodsReceiptListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<GoodsReceiptDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Tworzę dane.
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

    // Obsługuję dane.
    Task<GoodsReceiptDto?> ConfirmAsync(
        int id,
        string performedByUserId,
        CancellationToken cancellationToken);

}
