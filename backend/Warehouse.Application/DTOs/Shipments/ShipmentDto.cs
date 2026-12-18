namespace Warehouse.Application.DTOs.Shipments;

// Wysyłka zwracana do klienta; Revision przydaje się przy kontroli współbieżności.
public record ShipmentDto(
    int Id,
    string Number,
    int WarehouseOrderId,
    string WarehouseOrderNumber,
    string CarrierName,
    string? TrackingNumber,
    string Status,
    DateTime CreatedAtUtc,
    DateTime? ShippedAtUtc,
    int Revision,
    string? CreatedByUserId = null,
    string? ShippedByUserId = null
);
