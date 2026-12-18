using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.UserAuditEvents;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje do przygotowania raportów audytu użytkowników.
public interface IUserAuditReportService
{
    // Pobieram raport.
    Task<PagedResult<UserAuditEventDto>>
        GetReportPageAsync(
            UserAuditEventReportQuery query,
            CancellationToken cancellationToken);
}
