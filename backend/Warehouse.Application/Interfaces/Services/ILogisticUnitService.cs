
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.LogisticUnits;
using Warehouse.Application.DTOs.LogisticUnitMovements;
using Warehouse.Application.DTOs.LogisticUnitEvents;


namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje do obsługi palet.
public interface ILogisticUnitService
{
    // Pobieram stronę wyników dla palet.
    Task<PagedResult<LogisticUnitDto>> GetPageAsync(
        LogisticUnitListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<LogisticUnitDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Tworzę nowy wpis dotyczący palet.
    Task<LogisticUnitDto> CreateAsync(
        CreateLogisticUnitRequest request,
        string performedByUserId,
        CancellationToken cancellationToken);

    // Przetwarzam dane dotyczące palet.
    Task<LogisticUnitDto?> StoreAsync(
        int id,
        StoreLogisticUnitRequest request,
        string performedByUserId,
        CancellationToken cancellationToken);

    // Przetwarzam dane dotyczące palet.
    Task<LogisticUnitMovementDto?> MoveAsync(
        int id,
        MoveLogisticUnitRequest request,
        string performedByUserId,
        CancellationToken cancellationToken);

    // Pobieram stronę wyników dla palet.
    Task<PagedResult<LogisticUnitMovementDto>?> GetMovementsPageAsync(
        int id,
        LogisticUnitMovementListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<LogisticUnitMovementDto?> GetMovementByIdAsync(
        int id,
        int movementId,
        CancellationToken cancellationToken);

    // Pobieram raport.
    Task<PagedResult<LogisticUnitMovementReportItemDto>>
        GetMovementReportPageAsync(
            LogisticUnitMovementReportQuery query,
            CancellationToken cancellationToken);

    // Pobieram stronę wyników dla palet.
    Task<PagedResult<LogisticUnitEventDto>?>
        GetEventsPageAsync(
            int id,
            LogisticUnitEventListQuery query,
            CancellationToken cancellationToken);

    // Pobieram raport.
    Task<PagedResult<LogisticUnitEventDto>>
        GetEventReportPageAsync(
            LogisticUnitEventReportQuery query,
            CancellationToken cancellationToken);
}
