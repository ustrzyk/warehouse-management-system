using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Picking;

namespace Warehouse.Application.Interfaces.Services;

public interface IPickingService
{
    Task<PickingOperationDto?> CreateAsync(
        int orderId,
        CreatePickingRequest request,
        string pickedByUserId,
        CancellationToken cancellationToken);

    Task<PagedResult<PickingOperationDto>?> GetPageAsync(
        int orderId,
        PickingListQuery query,
        CancellationToken cancellationToken);

    Task<PickingOperationDto?> GetByIdAsync(
        int orderId,
        int pickingId,
        CancellationToken cancellationToken);

    Task<PagedResult<PickingReportItemDto>>
        GetReportPageAsync(
            PickingReportQuery query,
            CancellationToken cancellationToken);

    Task<PagedResult<PickingWorkerReportItemDto>>
        GetWorkerReportPageAsync(
            PickingWorkerReportQuery query,
            CancellationToken cancellationToken);
}
