
using System.ComponentModel.DataAnnotations;

namespace Warehouse.Application.DTOs.WarehouseZones;

// Dane nowej strefy w wybranym magazynie.
public class CreateWarehouseZoneRequest
{
    [Range(1, int.MaxValue)]
    public int WarehouseId { get; set; }

    [Required]
    [StringLength(30, MinimumLength = 1)]
    public string Code { get; set; } = string.Empty;

    [Required]
    [StringLength(150, MinimumLength = 1)]
    public string Name { get; set; } = string.Empty;
}
