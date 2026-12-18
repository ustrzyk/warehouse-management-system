
using System.ComponentModel.DataAnnotations;

namespace Warehouse.Application.DTOs.LogisticUnits;

// Dane, które przesyłam przy tworzeniu nowej palety.
public class CreateLogisticUnitRequest
{
    [Required]
    [StringLength(50, MinimumLength = 1)]
    public string Code { get; set; } = string.Empty;
}
