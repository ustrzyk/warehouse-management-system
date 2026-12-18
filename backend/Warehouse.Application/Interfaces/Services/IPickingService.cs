using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Picking;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje potrzebne do obsługi kompletacji zamówień.
public interface IPickingService
{
    // Tworzę nowy wpis dotyczący kompletacji zamówień.
    Task<PickingOperationDto?> CreateAsync(
        int orderId,
        CreatePickingRequest request,
        string pickedByUserId,
        CancellationToken cancellationToken);

    // Pobieram stronę wyników dla kompletacji zamówień.
    Task<PagedResult<PickingOperationDto>?> GetPageAsync(
        int orderId,
        PickingListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<PickingOperationDto?> GetByIdAsync(
        int orderId,
        int pickingId,
        CancellationToken cancellationToken);

    // Pobieram raport.
    Task<PagedResult<PickingReportItemDto>>
        GetReportPageAsync(
            PickingReportQuery query,
            CancellationToken cancellationToken);

    // Pobieram raport.
    Task<PagedResult<PickingWorkerReportItemDto>>
        GetWorkerReportPageAsync(
            PickingWorkerReportQuery query,
            CancellationToken cancellationToken);
}
