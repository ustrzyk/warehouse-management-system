using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.UserAuditEvents;

namespace Warehouse.Application.Interfaces.Services;

public interface IUserAuditReportService
{
    Task<PagedResult<UserAuditEventDto>>
        GetReportPageAsync(
            UserAuditEventReportQuery query,
            CancellationToken cancellationToken);
}
