
using Warehouse.Application.DTOs.LogisticUnitItems;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje do obsługi palet.
public interface ILogisticUnitItemService
{
    // Pobieram pozycję.
    Task<IReadOnlyList<LogisticUnitItemDto>?> GetItemsAsync(
        int logisticUnitId,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<LogisticUnitItemDto?> GetByIdAsync(
        int logisticUnitId,
        int itemId,
        CancellationToken cancellationToken);

    // Tworzę nowy wpis dotyczący palet.
    Task<LogisticUnitItemDto?> CreateAsync(
        int logisticUnitId,
        CreateLogisticUnitItemRequest request,
        CancellationToken cancellationToken);
}
