using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IUserSecurityAuditService
{
    // Obsługuję dane.
    Task RecordAsync(UserAuditEvent auditEvent);
}
