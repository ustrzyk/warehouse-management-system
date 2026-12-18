using System.ComponentModel.DataAnnotations;

namespace Warehouse.Application.DTOs.UnitsOfMeasure;

// Dane do edycji jednostki miary.
public class UpdateUnitOfMeasureRequest
{
    [Required]
    [StringLength(20, MinimumLength = 1)]
    public string Code { get; set; } = string.Empty;

    [Required]
    [StringLength(100, MinimumLength = 1)]
    public string Name { get; set; } = string.Empty;

    [Required]
    [StringLength(20, MinimumLength = 1)]
    public string Symbol { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;
}