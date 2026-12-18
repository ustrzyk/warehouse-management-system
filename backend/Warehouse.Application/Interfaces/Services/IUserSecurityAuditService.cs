using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje do rejestrowania zdarzeń bezpieczeństwa.
public interface IUserSecurityAuditService
{
    // Przetwarzam dane dotyczące zdarzeń bezpieczeństwa.
    Task RecordAsync(UserAuditEvent auditEvent);
}
