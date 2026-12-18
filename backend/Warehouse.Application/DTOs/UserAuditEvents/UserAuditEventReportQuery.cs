using System.ComponentModel.DataAnnotations;
using Warehouse.Domain.Enums;

namespace Warehouse.Application.DTOs.UserAuditEvents;

// Filtry raportu audytu: typ zdarzenia, wykonawca, użytkownik docelowy i daty.
public sealed class UserAuditEventReportQuery
    : IValidatableObject
{
    [Range(1, 100000)]
    public int Page { get; set; } = 1;

    [Range(1, 100)]
    public int PageSize { get; set; } = 20;

    [EnumDataType(typeof(UserAuditEventType))]
    public UserAuditEventType? EventType { get; set; }

    [StringLength(450)]
    public string? PerformedByUserId { get; set; }

    [StringLength(450)]
    public string? TargetUserId { get; set; }

    [StringLength(100)]
    public string? Search { get; set; }

    public DateTimeOffset? FromUtc { get; set; }

    public DateTimeOffset? ToUtc { get; set; }

    // Odrzucam odwrócony albo pusty zakres dat.
    public IEnumerable<ValidationResult> Validate(
        ValidationContext validationContext)
    {
        if (FromUtc.HasValue &&
            ToUtc.HasValue &&
            FromUtc.Value >= ToUtc.Value)
        {
            yield return new ValidationResult(
                "Data końcowa musi być późniejsza " +
                "od początkowej.",
                new[]
                {
                    nameof(FromUtc),
                    nameof(ToUtc)
                });
        }
    }
}
