using Warehouse.Domain.Enums;

namespace Warehouse.Domain.Entities;

// Wpis historii palety; kody lokalizacji i dokumentów zapisuję jako migawkę z chwili zdarzenia.
public class LogisticUnitEvent
{
    public int Id { get; set; }

    public int LogisticUnitId { get; set; }

    public LogisticUnit LogisticUnit { get; set; } = null!;

    public string LogisticUnitCode { get; set; } = string.Empty;

    public LogisticUnitEventType EventType { get; set; }

    public DateTime OccurredAtUtc { get; set; }

    public string PerformedByUserId { get; set; } = string.Empty;

    public int? FromStorageLocationId { get; set; }

    public string? FromLocationCode { get; set; }

    public int? ToStorageLocationId { get; set; }

    public string? ToLocationCode { get; set; }

    public int? GoodsReceiptId { get; set; }

    public string? GoodsReceiptNumber { get; set; }

    public string? Note { get; set; }
}