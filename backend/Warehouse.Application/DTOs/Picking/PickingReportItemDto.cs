namespace Warehouse.Application.DTOs.Picking;

// Wiersz raportu kompletacji z numerem zamówienia i magazynem.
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