using System.ComponentModel.DataAnnotations;
using Warehouse.Domain.Enums;

namespace Warehouse.Application.DTOs.LogisticUnitEvents;

// Filtry historii zdarzeń palety: typ, użytkownik i zakres dat.
public class LogisticUnitEventListQuery
    : IValidatableObject
{
    [Range(1, 100000)]
    public int Page { get; set; } = 1;

    [Range(1, 100)]
    public int PageSize { get; set; } = 20;

    [EnumDataType(typeof(LogisticUnitEventType))]
    public LogisticUnitEventType? EventType { get; set; }

    [StringLength(450)]
    public string? UserId { get; set; }

    public DateTimeOffset? FromUtc { get; set; }

    public DateTimeOffset? ToUtc { get; set; }

    // Odrzucam zakres dat, w którym początek nie jest przed końcem.
    public IEnumerable<ValidationResult> Validate(
        ValidationContext validationContext)
    {
        if (FromUtc.HasValue &&
            ToUtc.HasValue &&
            FromUtc.Value >= ToUtc.Value)
        {
            yield return new ValidationResult(
                "Data końcowa musi być późniejsza od początkowej.",
                new[]
                {
                    nameof(FromUtc),
                    nameof(ToUtc)
                });
        }
    }
}