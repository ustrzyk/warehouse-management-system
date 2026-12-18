namespace Warehouse.Application.DTOs.Picking;

// Podsumowanie pracy jednego kompletującego: liczba operacji, zamówień i produktów.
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