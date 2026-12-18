
using Warehouse.Application.DTOs.Shipments;
using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IShipmentRepository
{
    // Pobieram dane.
    Task<(IReadOnlyList<Shipment> Items, int TotalCount)>
        GetPageAsync(
            ShipmentListQuery query,
            CancellationToken cancellationToken);

    // Pobieram zamówienie.
    Task<WarehouseOrder?> GetOrderByIdAsync(
        int orderId,
        CancellationToken cancellationToken);

    // Obsługuję zamówienie.
    Task<bool> ExistsForOrderAsync(
        int orderId,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<Shipment?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Pobieram zamówienie.
    Task<Shipment?> GetByOrderIdAsync(
        int orderId,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<Shipment?> GetTrackedByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Tworzę dane.
    Task AddAsync(
        Shipment shipment,
        CancellationToken cancellationToken);

    // Zapisuję dane.
    Task SaveChangesAsync(CancellationToken cancellationToken);
}
