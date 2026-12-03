namespace Warehouse.Application.DTOs.Picking;

public sealed record PickingReportItemDto(
    int Id,
    int WarehouseOrderId,
    string WarehouseOrderNumber,
    int WarehouseId,
    string WarehouseCode,
    string ProductCode,
    string? BatchNumber,
    string LogisticUnitCode,
    string SourceLocationCode,
    decimal Quantity,
    DateTime PickedAtUtc
);