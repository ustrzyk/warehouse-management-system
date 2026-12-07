using Warehouse.Application.DTOs.UserAuditEvents;

namespace Warehouse.Application.Interfaces.Repositories;

public interface IUserAuditEventRepository
{
    Task<(
        IReadOnlyList<UserAuditEventDto> Items,
        int TotalCount)>
        GetReportPageAsync(
            UserAuditEventReportQuery query,
            CancellationToken cancellationToken);
}
