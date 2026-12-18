using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.DTOs.LogisticUnits;

// Widok palety; zaznaczam też, czy powstała z przyjęcia towaru.
public record LogisticUnitDto(
    int Id,
    string Code,
    string Status,
    int? StorageLocationId,
    string? StorageLocationCode,
    DateTime CreatedAtUtc,
    bool IsGeneratedByGoodsReceipt,
    int? SourceWarehouseId
);
