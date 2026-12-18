using System.ComponentModel.DataAnnotations;

namespace Warehouse.Application.DTOs.LogisticUnitEvents;

// Rozszerzam filtry historii o konkretną paletę i wyszukiwanie do raportu.
public class LogisticUnitEventReportQuery
    : LogisticUnitEventListQuery
{
    [Range(1, int.MaxValue)]
    public int? LogisticUnitId { get; set; }

    [StringLength(100)]
    public string? Search { get; set; }
}