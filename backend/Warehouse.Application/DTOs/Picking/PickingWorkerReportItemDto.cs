namespace Warehouse.Application.DTOs.Picking;

public sealed record PickingWorkerReportItemDto(
    string UserId,
    string? UserName,
    string? FullName,
    int OperationCount,
    int OrderCount,
    int ProductCount,
    DateTime FirstPickedAtUtc,
    DateTime LastPickedAtUtc
);