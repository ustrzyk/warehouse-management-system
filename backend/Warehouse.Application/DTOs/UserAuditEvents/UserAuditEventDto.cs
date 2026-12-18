using Warehouse.Domain.Enums;

namespace Warehouse.Application.DTOs.UserAuditEvents;

// Wpis audytu użytkownika w postaci do raportu.
public sealed record UserAuditEventDto(
    long Id,
    UserAuditEventType EventType,
    DateTime OccurredAtUtc,
    string PerformedByUserId,
    string? PerformedByEmail,
    string TargetUserId,
    string TargetUserEmail,
    string TargetUserFullName,
    string? PreviousValue,
    string? NewValue,
    string? Note
);
