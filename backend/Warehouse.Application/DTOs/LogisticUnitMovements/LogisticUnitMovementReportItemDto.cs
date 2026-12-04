namespace Warehouse.Application.DTOs.LogisticUnitMovements;

public sealed record LogisticUnitMovementReportItemDto(
    int Id,
    int LogisticUnitId,
    string LogisticUnitCode,
    int WarehouseId,
    string WarehouseCode,
    int FromStorageLocationId,
    string FromZoneCode,
    string FromLocationCode,
    int ToStorageLocationId,
    string ToZoneCode,
    string ToLocationCode,
    DateTime MovedAtUtc,
    string? Note
);