
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.LogisticUnits;
using Warehouse.Application.DTOs.LogisticUnitMovements;
using Warehouse.Application.DTOs.LogisticUnitEvents;


namespace Warehouse.Application.Interfaces.Services;

public interface ILogisticUnitService
{
    Task<PagedResult<LogisticUnitDto>> GetPageAsync(
        LogisticUnitListQuery query,
        CancellationToken cancellationToken);

    Task<LogisticUnitDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    Task<LogisticUnitDto> CreateAsync(
        CreateLogisticUnitRequest request,
        string performedByUserId,
        CancellationToken cancellationToken);

    Task<LogisticUnitDto?> StoreAsync(
        int id,
        StoreLogisticUnitRequest request,
        string performedByUserId,
        CancellationToken cancellationToken);

    Task<LogisticUnitMovementDto?> MoveAsync(
        int id,
        MoveLogisticUnitRequest request,
        string performedByUserId,
        CancellationToken cancellationToken);

    Task<PagedResult<LogisticUnitMovementDto>?> GetMovementsPageAsync(
        int id,
        LogisticUnitMovementListQuery query,
        CancellationToken cancellationToken);

    Task<LogisticUnitMovementDto?> GetMovementByIdAsync(
        int id,
        int movementId,
        CancellationToken cancellationToken);

    Task<PagedResult<LogisticUnitMovementReportItemDto>>
        GetMovementReportPageAsync(
            LogisticUnitMovementReportQuery query,
            CancellationToken cancellationToken);

    Task<PagedResult<LogisticUnitEventDto>?>
        GetEventsPageAsync(
            int id,
            LogisticUnitEventListQuery query,
            CancellationToken cancellationToken);

    Task<PagedResult<LogisticUnitEventDto>>
        GetEventReportPageAsync(
            LogisticUnitEventReportQuery query,
            CancellationToken cancellationToken);
}
