
using System.ComponentModel.DataAnnotations;

namespace Warehouse.Application.DTOs.WarehouseZones;

// Filtry i stronicowanie listy stref.
public class WarehouseZoneListQuery
{
    [Range(1, int.MaxValue)]
    public int? WarehouseId { get; set; }

    [StringLength(100)]
    public string? Search { get; set; }

    public bool? IsActive { get; set; }

    [Range(1, 100000)]
    public int Page { get; set; } = 1;

    [Range(1, 100)]
    public int PageSize { get; set; } = 20;
}
