
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Warehouse.Application.DTOs.Shipments;
using Warehouse.Application.Exceptions;
using Warehouse.Application.Interfaces.Repositories;
using Warehouse.Domain.Entities;
using Warehouse.Infrastructure.Persistence;

namespace Warehouse.Infrastructure.Repositories;

// Dostęp do bazy dla wysyłek powiązanych z zamówieniami.
public class ShipmentRepository : IShipmentRepository
{
    private readonly WarehouseDbContext _context;

    public ShipmentRepository(WarehouseDbContext context)
    {
        _context = context;
    }

    // Pobieram stronę wysyłek z filtrami po magazynie, frazie i statusie.
    public async Task<(
        IReadOnlyList<Shipment> Items,
        int TotalCount)> GetPageAsync(
            ShipmentListQuery filter,
            CancellationToken cancellationToken)
    {
        IQueryable<Shipment> query =
            _context.Shipments
                .AsNoTracking()
                .Include(x => x.WarehouseOrder);

        if (filter.WarehouseId.HasValue)
        {
            var warehouseId = filter.WarehouseId.Value;

            query = query.Where(x =>
                x.WarehouseOrder.WarehouseId == warehouseId);
        }

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var search = filter.Search.Trim();

            // Szukam po numerze wysyłki, zamówienia, przewoźniku i numerze śledzenia.
            query = query.Where(x =>
                x.Number.Contains(search) ||
                x.WarehouseOrder.Number.Contains(search) ||
                x.CarrierName.Contains(search) ||
                (x.TrackingNumber != null &&
                 x.TrackingNumber.Contains(search)));
        }

        if (filter.Status.HasValue)
        {
            var status = filter.Status.Value;

            query = query.Where(x =>
                x.Status == status);
        }

        var totalCount = await query.CountAsync(
            cancellationToken);

        // Sortuję od najnowszych i stronicuję.
        var items = await query
            .OrderByDescending(x => x.CreatedAtUtc)
            .ThenByDescending(x => x.Id)
            .Skip((filter.Page - 1) * filter.PageSize)
            .Take(filter.PageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    // Pobieram zamówienie, do którego tworzę wysyłkę.
    public Task<WarehouseOrder?> GetOrderByIdAsync(
        int orderId,
        CancellationToken cancellationToken)
    {
        return _context.WarehouseOrders
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.Id == orderId,
                cancellationToken);
    }

    // Sprawdzam, czy zamówienie ma już wysyłkę (jedna wysyłka na zamówienie).
    public Task<bool> ExistsForOrderAsync(
        int orderId,
        CancellationToken cancellationToken)
    {
        return _context.Shipments
            .AsNoTracking()
            .AnyAsync(
                x => x.WarehouseOrderId == orderId,
                cancellationToken);
    }

    // Pobieram wysyłkę z zamówieniem, tylko do odczytu.
    public Task<Shipment?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken)
    {
        return _context.Shipments
            .AsNoTracking()
            .Include(x => x.WarehouseOrder)
            .FirstOrDefaultAsync(
                x => x.Id == id,
                cancellationToken);
    }

    // Szukam wysyłki po Id zamówienia.
    public Task<Shipment?> GetByOrderIdAsync(
        int orderId,
        CancellationToken cancellationToken)
    {
        return _context.Shipments
            .AsNoTracking()
            .Include(x => x.WarehouseOrder)
            .FirstOrDefaultAsync(
                x => x.WarehouseOrderId == orderId,
                cancellationToken);
    }

    // Pobieram wysyłkę ze śledzeniem, np. do zmiany statusu.
    public Task<Shipment?> GetTrackedByIdAsync(
        int id,
        CancellationToken cancellationToken)
    {
        return _context.Shipments
            .Include(x => x.WarehouseOrder)
            .FirstOrDefaultAsync(
                x => x.Id == id,
                cancellationToken);
    }

    // Dodaję nową wysyłkę do kontekstu.
    public async Task AddAsync(
        Shipment shipment,
        CancellationToken cancellationToken)
    {
        await _context.Shipments.AddAsync(
            shipment, cancellationToken);
    }

    // Zapisuję zmiany; konflikt wersji i duplikat wysyłki zamieniam na wyjątki domenowe.
    public async Task SaveChangesAsync(
        CancellationToken cancellationToken)
    {
        try
        {
            await _context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException ex)
        {
            throw new ConcurrentShipmentModificationException(ex);
        }
        catch (DbUpdateException ex)
            when (ex.InnerException is SqlException
            { Number: 2601 or 2627 })
        {
            throw new ShipmentConflictException(
                "Wysyłka dla tego zamówienia już istnieje " +
                "lub jej numer jest zajety.",
                ex);
        }
    }
}
