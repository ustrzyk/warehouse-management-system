
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Shipments;
using Warehouse.Application.Exceptions;
using Warehouse.Application.Interfaces.Repositories;
using Warehouse.Application.Interfaces.Services;
using Warehouse.Domain.Entities;
using Warehouse.Domain.Enums;

namespace Warehouse.Application.Services;

// Obsługuję reguły biznesowe wysyłek.
public class ShipmentService : IShipmentService
{
    private readonly IShipmentRepository _repository;

    public ShipmentService(IShipmentRepository repository)
    {
        _repository = repository;
    }

    private static void ValidateActor(string userId)
    {
        if (string.IsNullOrWhiteSpace(userId) ||
            userId.Length > 450)
        {
            throw new InvalidShipmentException(
                "Brak prawidłowego identyfikatora użytkownika.");
        }
    }

    // Pobieram stronę wyników dla wysyłek.
    public async Task<PagedResult<ShipmentDto>> GetPageAsync(
        ShipmentListQuery query,
        CancellationToken cancellationToken)
    {
        var (items, totalCount) =
            await _repository.GetPageAsync(
                query, cancellationToken);

        return new PagedResult<ShipmentDto>(
            items.Select(MapToDto).ToList(),
            totalCount,
            query.Page,
            query.PageSize);
    }

    // Pobieram dane po identyfikatorze.
    public async Task<ShipmentDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken)
    {
        var shipment = await _repository.GetByIdAsync(
            id, cancellationToken);

        return shipment is null ? null : MapToDto(shipment);
    }

    // Pobieram zamówienie.
    public async Task<ShipmentDto?> GetByOrderIdAsync(
        int orderId,
        CancellationToken cancellationToken)
    {
        var shipment = await _repository.GetByOrderIdAsync(
            orderId, cancellationToken);

        return shipment is null ? null : MapToDto(shipment);
    }

    // Tworzę nowy wpis dotyczący wysyłek.
    public async Task<ShipmentDto> CreateAsync(
        CreateShipmentRequest request,
        string performedByUserId,
        CancellationToken cancellationToken)
    {
        ValidateActor(performedByUserId);

        if (string.IsNullOrWhiteSpace(request.CarrierName))
        {
            throw new InvalidShipmentException(
                "Przewoźnik nie może być pusty.");
        }

        var order = await _repository.GetOrderByIdAsync(
            request.WarehouseOrderId, cancellationToken);

        if (order is null)
        {
            throw new InvalidShipmentException(
                "Zamówienie nie istnieje.");
        }

        if (order.Status != WarehouseOrderStatus.Completed)
        {
            throw new InvalidShipmentException(
                "Wysyłkę można utworzyć tylko dla zamówienia Completed.");
        }

        if (await _repository.ExistsForOrderAsync(
            order.Id, cancellationToken))
        {
            throw new ShipmentConflictException(
                "Wysyłka dla tego zamówienia już istnieje.");
        }

        var shipment = new Shipment
        {
            Number = $"SHP-{order.Id:D8}",
            WarehouseOrderId = order.Id,

            CarrierName = request.CarrierName.Trim(),

            TrackingNumber = string.IsNullOrWhiteSpace(
                request.TrackingNumber)
                ? null
                : request.TrackingNumber.Trim(),

            Status = ShipmentStatus.Prepared,

            CreatedAtUtc = DateTime.UtcNow,
            CreatedByUserId = performedByUserId,

            Revision = 0
        };

        await _repository.AddAsync(
            shipment, cancellationToken);

        await _repository.SaveChangesAsync(
            cancellationToken);

        var created = await _repository.GetByIdAsync(
            shipment.Id, cancellationToken);

        return created is null
            ? throw new InvalidOperationException(
                "Created shipment could not be loaded.")
            : MapToDto(created);
    }

    // Przetwarzam dane dotyczące wysyłek.
    public async Task<ShipmentDto?> DispatchAsync(
        int id,
        string performedByUserId,
        CancellationToken cancellationToken)
    {
        ValidateActor(performedByUserId);

        var shipment = await _repository.GetTrackedByIdAsync(
            id, cancellationToken);

        if (shipment is null)
            return null;

        if (shipment.Status != ShipmentStatus.Prepared)
        {
            throw new ShipmentConflictException(
                "Wysyłka została już potwierdzona.");
        }

        var order = shipment.WarehouseOrder;

        if (order.Status != WarehouseOrderStatus.Completed)
        {
            throw new ShipmentConflictException(
                "Zamówienie nie ma statusu Completed.");
        }

        var now = DateTime.UtcNow;

        // Potwierdzenie wysyłki i zapis użytkownika.
        shipment.Status = ShipmentStatus.Shipped;
        shipment.ShippedAtUtc = now;
        shipment.ShippedByUserId = performedByUserId;
        shipment.Revision++;

        // Aktualizacja zamówienia.
        order.Status = WarehouseOrderStatus.Shipped;
        order.ShippedAtUtc = now;
        order.Revision++;

        // Jeden atomowy zapis.
        await _repository.SaveChangesAsync(
            cancellationToken);

        return MapToDto(shipment);
    }

    // Przekształcam dane: dane.
    private static ShipmentDto MapToDto(Shipment shipment)
    {
        return new ShipmentDto(
            shipment.Id,
            shipment.Number,
            shipment.WarehouseOrderId,
            shipment.WarehouseOrder.Number,
            shipment.CarrierName,
            shipment.TrackingNumber,
            shipment.Status.ToString(),
            shipment.CreatedAtUtc,
            shipment.ShippedAtUtc,
            shipment.Revision,
            shipment.CreatedByUserId,
            shipment.ShippedByUserId);
    }
}
