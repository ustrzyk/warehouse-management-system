using System.ComponentModel.DataAnnotations;

namespace Warehouse.Application.DTOs.Picking;

// Filtry raportu kompletacji: magazyn, fraza, produkt i zakres dat.
public sealed class PickingReportQuery : IValidatableObject
{
    [Range(1, int.MaxValue)]
    public int? WarehouseId { get; set; }

    [StringLength(100)]
    public string? Search { get; set; }

    [StringLength(100)]
    public string? ProductCode { get; set; }

    public DateTimeOffset? FromUtc { get; set; }

    public DateTimeOffset? ToUtc { get; set; }

    [Range(1, 100000)]
    public int Page { get; set; } = 1;

    [Range(1, 100)]
    public int PageSize { get; set; } = 20;

    // Blokuję zakres, w którym data początkowa nie jest przed końcową.
    public IEnumerable<ValidationResult> Validate(
        ValidationContext validationContext)
    {
        if (FromUtc.HasValue &&
            ToUtc.HasValue &&
            FromUtc.Value >= ToUtc.Value)
        {
            yield return new ValidationResult(
                "Data początkowa musi być wcześniejsza " +
                "od daty końcowej.",
                new[]
                {
                    nameof(FromUtc),
                    nameof(ToUtc)
                });
        }
    }
}