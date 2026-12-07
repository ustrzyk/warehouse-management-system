using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Services;

public interface IUserSecurityAuditService
{
    Task RecordAsync(UserAuditEvent auditEvent);
}
