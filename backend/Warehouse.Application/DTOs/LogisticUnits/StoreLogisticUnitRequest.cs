
using System.ComponentModel.DataAnnotations;

namespace Warehouse.Application.DTOs.LogisticUnits;

// Lokalizacja, na którą odkładam paletę.
public class StoreLogisticUnitRequest
{
    [Range(1, int.MaxValue)]
    public int StorageLocationId { get; set; }
}
