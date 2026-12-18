using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.UserAuditEvents;
using Warehouse.Application.Interfaces.Repositories;
using Warehouse.Application.Interfaces.Services;

namespace Warehouse.Application.Services;

// Obsługuję reguły biznesowe raportów audytu użytkowników.
public sealed class UserAuditReportService
    : IUserAuditReportService
{
    private readonly IUserAuditEventRepository
        _repository;

    public UserAuditReportService(
        IUserAuditEventRepository repository)
    {
        _repository = repository;
    }

    // Pobieram raport.
    public async Task<PagedResult<UserAuditEventDto>>
        GetReportPageAsync(
            UserAuditEventReportQuery query,
            CancellationToken cancellationToken)
    {
        var (items, totalCount) =
            await _repository.GetReportPageAsync(
                query,
                cancellationToken);

        return new PagedResult<UserAuditEventDto>(
            items,
            totalCount,
            query.Page,
            query.PageSize);
    }
}
