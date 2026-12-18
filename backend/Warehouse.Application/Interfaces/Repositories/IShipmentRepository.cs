
using Warehouse.Application.DTOs.Shipments;
using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje do obsługi wysyłek.
public interface IShipmentRepository
{
    // Pobieram stronę wyników dla wysyłek.
    Task<(IReadOnlyList<Shipment> Items, int TotalCount)>
        GetPageAsync(
            ShipmentListQuery query,
            CancellationToken cancellationToken);

    // Pobieram zamówienie.
    Task<WarehouseOrder?> GetOrderByIdAsync(
        int orderId,
        CancellationToken cancellationToken);

    // Sprawdzam, czy zamówienie istnieje.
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

    // Dodaję nowy wpis do zapisu.
    Task AddAsync(
        Shipment shipment,
        CancellationToken cancellationToken);

    // Zapisuję zmiany w bazie danych.
    Task SaveChangesAsync(CancellationToken cancellationToken);
}
