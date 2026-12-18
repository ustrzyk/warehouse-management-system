using Warehouse.Application.DTOs.UserAuditEvents;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje do zapisywania zdarzeń audytu użytkowników.
public interface IUserAuditEventRepository
{
    // Pobieram raport.
    Task<(
        IReadOnlyList<UserAuditEventDto> Items,
        int TotalCount)>
        GetReportPageAsync(
            UserAuditEventReportQuery query,
            CancellationToken cancellationToken);
}
