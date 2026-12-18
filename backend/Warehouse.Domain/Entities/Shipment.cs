
using Warehouse.Domain.Enums;

namespace Warehouse.Domain.Entities;

// Wysyłka skompletowanego zamówienia: przewoźnik, numer śledzenia i status.
public class Shipment
{
    public int Id { get; set; }

    public string Number { get; set; } = string.Empty;

    public int WarehouseOrderId { get; set; }

    public WarehouseOrder WarehouseOrder { get; set; } = null!;

    public string CarrierName { get; set; } = string.Empty;

    public string? TrackingNumber { get; set; }

    public ShipmentStatus Status { get; set; }
        = ShipmentStatus.Prepared;

    public DateTime CreatedAtUtc { get; set; }
        = DateTime.UtcNow;

    public string? CreatedByUserId { get; set; }

    public DateTime? ShippedAtUtc { get; set; }

    public string? ShippedByUserId { get; set; }

    // Rewizja i RowVersion służą mi do wykrywania równoległych zmian wysyłki.
    public int Revision { get; set; }

    public byte[] RowVersion { get; set; }
        = Array.Empty<byte>();
}
