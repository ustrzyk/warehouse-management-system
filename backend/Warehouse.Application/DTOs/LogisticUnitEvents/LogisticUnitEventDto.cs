namespace Warehouse.Application.DTOs.LogisticUnitEvents;

// Zdarzenie z historii palety, uzupełnione o dane użytkownika, który je wykonał.
public record LogisticUnitEventDto(
    int Id,
    int LogisticUnitId,
    string LogisticUnitCode,
    string EventType,
    DateTime OccurredAtUtc,
    string PerformedByUserId,
    string? PerformedByUserName,
    string? PerformedByFullName,
    int? FromStorageLocationId,
    string? FromLocationCode,
    int? ToStorageLocationId,
    string? ToLocationCode,
    int? GoodsReceiptId,
    string? GoodsReceiptNumber,
    string? Note
);