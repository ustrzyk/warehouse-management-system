using Warehouse.Domain.Enums;

namespace Warehouse.Domain.Entities;

// Wpis audytu bezpieczeństwa: kto, komu i co zmienił na koncie użytkownika.
public sealed class UserAuditEvent
{
    public long Id { get; set; }

    public UserAuditEventType EventType { get; set; }

    public DateTime OccurredAtUtc { get; set; }

    public string PerformedByUserId { get; set; }
        = string.Empty;

    public string? PerformedByEmail { get; set; }

    public string TargetUserId { get; set; }
        = string.Empty;

    public string TargetUserEmail { get; set; }
        = string.Empty;

    public string TargetUserFullName { get; set; }
        = string.Empty;

    // Wartość przed i po zmianie, np. stara i nowa rola.
    public string? PreviousValue { get; set; }

    public string? NewValue { get; set; }

    public string? Note { get; set; }
}
