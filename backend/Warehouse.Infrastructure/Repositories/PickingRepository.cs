
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Warehouse.Application.DTOs.Picking;
using Warehouse.Application.Exceptions;
using Warehouse.Application.Interfaces.Repositories;
using Warehouse.Domain.Entities;
using Warehouse.Infrastructure.Persistence;

namespace Warehouse.Infrastructure.Repositories;

// Dostęp do bazy dla operacji kompletacji i raportów pobrań.
public class PickingRepository : IPickingRepository
{
    private readonly WarehouseDbContext _context;

    public PickingRepository(WarehouseDbContext context)
    {
        _context = context;
    }

    // Sprawdzam, czy zamówienie w ogóle istnieje.
    public Task<bool> OrderExistsAsync(
        int orderId,
        CancellationToken cancellationToken)
    {
        return _context.WarehouseOrders
            .AsNoTracking()
            .AnyAsync(x => x.Id == orderId, cancellationToken);
    }

    // Szukam operacji po RequestId, żeby powtórzone żądanie nie pobrało towaru drugi raz.
    public Task<PickingOperation?> GetByRequestIdAsync(
        Guid requestId,
        CancellationToken cancellationToken)
    {
        return _context.PickingOperations
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.RequestId == requestId,
                cancellationToken);
    }

    // Pobieram śledzoną pozycję zamówienia razem z zamówieniem i magazynem.
    public Task<WarehouseOrderItem?> GetTrackedOrderItemAsync(
        int orderId,
        int orderItemId,
        CancellationToken cancellationToken)
    {
        return _context.WarehouseOrderItems
            .Include(x => x.WarehouseOrder)
                .ThenInclude(x => x.Warehouse)
            .FirstOrDefaultAsync(
                x => x.Id == orderItemId &&
                     x.WarehouseOrderId == orderId,
                cancellationToken);
    }

    // Pobieram śledzoną pozycję palety razem z lokalizacją, strefą i magazynem.
    public Task<LogisticUnitItem?> GetTrackedPalletItemAsync(
        int logisticUnitItemId,
        CancellationToken cancellationToken)
    {
        return _context.LogisticUnitItems
            .Include(x => x.Product)
            .Include(x => x.ProductBatch)
            .Include(x => x.LogisticUnit)
                .ThenInclude(x => x.StorageLocation)
                    .ThenInclude(x => x!.WarehouseZone)
                        .ThenInclude(x => x.Warehouse)
            .FirstOrDefaultAsync(
                x => x.Id == logisticUnitItemId,
                cancellationToken);
    }

    // Sumuję już pobraną ilość dla pozycji zamówienia; brak operacji to zero.
    public async Task<decimal> GetPickedQuantityAsync(
        int orderItemId,
        CancellationToken cancellationToken)
    {
        var total = await _context.PickingOperations
            .AsNoTracking()
            .Where(x => x.WarehouseOrderItemId == orderItemId)
            .SumAsync(
                x => (decimal?)x.Quantity,
                cancellationToken);

        return total ?? 0m;
    }

    // Dodaję nową operację kompletacji do kontekstu.
    public async Task AddAsync(
        PickingOperation operation,
        CancellationToken cancellationToken)
    {
        await _context.PickingOperations.AddAsync(
            operation, cancellationToken);
    }

    // Zapisuję zmiany; konflikt współbieżny i duplikat zamieniam na wyjątki kompletacji.
    public async Task SaveChangesAsync(
        CancellationToken cancellationToken)
    {
        try
        {
            await _context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException ex)
        {
            throw new ConcurrentPickingOperationException(ex);
        }
        catch (DbUpdateException ex)
            when (ex.InnerException is SqlException
            { Number: 2601 or 2627 })
        {
            throw new PickingConflictException(
                "Konflikt zapisu operacji kompletacji.",
                ex);
        }
    }

    // Pobieram stronę operacji kompletacji dla zamówienia, od najnowszych.
    public async Task<(
        IReadOnlyList<PickingOperation> Items,
        int TotalCount)> GetPageAsync(
        int orderId,
        PickingListQuery query,
        CancellationToken cancellationToken)
    {
        var operations = _context.PickingOperations
            .AsNoTracking()
            .Where(x => x.WarehouseOrderId == orderId);

        var totalCount = await operations.CountAsync(
            cancellationToken);

        var items = await operations
            .OrderByDescending(x => x.PickedAtUtc)
            .ThenByDescending(x => x.Id)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    // Pobieram jedną operację, pilnując, żeby należała do tego zamówienia.
    public Task<PickingOperation?> GetByIdAsync(
        int orderId,
        int pickingId,
        CancellationToken cancellationToken)
    {
        return _context.PickingOperations
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.WarehouseOrderId == orderId &&
                     x.Id == pickingId,
                cancellationToken);
    }

    // Buduję raport pobrań z filtrami po magazynie, produkcie, frazie i zakresie dat.
    public async Task<(
        IReadOnlyList<PickingReportItemDto> Items,
        int TotalCount)>
        GetReportPageAsync(
            PickingReportQuery filter,
            CancellationToken cancellationToken)
    {
        IQueryable<PickingOperation> query =
            _context.PickingOperations.AsNoTracking();

        if (filter.WarehouseId.HasValue)
        {
            var warehouseId = filter.WarehouseId.Value;

            query = query.Where(x =>
                x.WarehouseOrder.WarehouseId == warehouseId);
        }

        if (!string.IsNullOrWhiteSpace(filter.ProductCode))
        {
            var productCode = filter.ProductCode.Trim();

            query = query.Where(x =>
                x.ProductCode.Contains(productCode));
        }

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var search = filter.Search.Trim();

            // Szukam po numerze zamówienia, produkcie, palecie, lokalizacji i partii.
            query = query.Where(x =>
                x.WarehouseOrder.Number.Contains(search) ||
                x.ProductCode.Contains(search) ||
                x.LogisticUnitCode.Contains(search) ||
                x.SourceLocationCode.Contains(search) ||
                (x.BatchNumber != null &&
                 x.BatchNumber.Contains(search)));
        }

        if (filter.FromUtc.HasValue)
        {
            var fromUtc = filter.FromUtc.Value.UtcDateTime;

            query = query.Where(x =>
                x.PickedAtUtc >= fromUtc);
        }

        if (filter.ToUtc.HasValue)
        {
            var toUtc = filter.ToUtc.Value.UtcDateTime;

            query = query.Where(x =>
                x.PickedAtUtc < toUtc);
        }

        var totalCount = await query.CountAsync(
            cancellationToken);

        // Sortuję od najnowszych pobrań, stronicuję i rzutuję na DTO raportu.
        var items = await query
            .OrderByDescending(x => x.PickedAtUtc)
            .ThenByDescending(x => x.Id)
            .Skip((filter.Page - 1) * filter.PageSize)
            .Take(filter.PageSize)
            .Select(x => new PickingReportItemDto(
                x.Id,
                x.WarehouseOrderId,
                x.WarehouseOrder.Number,
                x.WarehouseOrder.WarehouseId,
                x.WarehouseOrder.Warehouse.Code,
                x.ProductCode,
                x.BatchNumber,
                x.LogisticUnitCode,
                x.SourceLocationCode,
                x.Quantity,
                x.PickedAtUtc))
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    // Buduję raport wydajności magazynierów: operacje zgrupowane per użytkownik.
    public async Task<(
        IReadOnlyList<PickingWorkerReportItemDto> Items,
        int TotalCount)>
        GetWorkerReportPageAsync(
            PickingWorkerReportQuery filter,
            CancellationToken cancellationToken)
    {
        // Pomijam operacje bez przypisanego użytkownika.
        IQueryable<PickingOperation> query =
            _context.PickingOperations
                .AsNoTracking()
                .Where(x => x.PickedByUserId != null);

        if (filter.WarehouseId.HasValue)
        {
            var warehouseId = filter.WarehouseId.Value;

            query = query.Where(x =>
                x.WarehouseOrder.WarehouseId == warehouseId);
        }

        if (!string.IsNullOrWhiteSpace(filter.UserId))
        {
            var userId = filter.UserId.Trim();

            query = query.Where(x =>
                x.PickedByUserId == userId);
        }

        if (filter.FromUtc.HasValue)
        {
            var fromUtc = filter.FromUtc.Value.UtcDateTime;

            query = query.Where(x =>
                x.PickedAtUtc >= fromUtc);
        }

        if (filter.ToUtc.HasValue)
        {
            var toUtc = filter.ToUtc.Value.UtcDateTime;

            query = query.Where(x =>
                x.PickedAtUtc < toUtc);
        }

        // Grupuję po użytkowniku: liczba operacji, zamówień, produktów i zakres czasu.
        var grouped = query
            .GroupBy(x => x.PickedByUserId!)
            .Select(g => new
            {
                UserId = g.Key,
                OperationCount = g.Count(),
                OrderCount = g.Select(x => x.WarehouseOrderId)
                    .Distinct()
                    .Count(),
                ProductCount = g.Select(x => x.ProductCode)
                    .Distinct()
                    .Count(),
                FirstPickedAtUtc = g.Min(x => x.PickedAtUtc),
                LastPickedAtUtc = g.Max(x => x.PickedAtUtc)
            });

        var totalCount = await grouped.CountAsync(
            cancellationToken);

        // Sortuję grupy po ostatnim pobraniu i stronicuję już po zgrupowaniu.
        var rows = await grouped
            .OrderBy(x => x.LastPickedAtUtc)
            .ThenBy(x => x.UserId)
            .Skip((filter.Page - 1) * filter.PageSize)
            .Take(filter.PageSize)
            .ToListAsync(cancellationToken);

        // Dociągam login i nazwisko tylko dla użytkowników z bieżącej strony.
        var userIds = rows
            .Select(x => x.UserId)
            .Distinct()
            .ToList();

        var users = await _context.Users
            .AsNoTracking()
            .Where(x => userIds.Contains(x.Id))
            .Select(x => new
            {
                x.Id,
                x.UserName,
                x.FullName
            })
            .ToDictionaryAsync(
                x => x.Id,
                cancellationToken);

        var items = rows
            .Select(x =>
            {
                users.TryGetValue(
                    x.UserId,
                    out var user);

                return new PickingWorkerReportItemDto(
                    x.UserId,
                    user?.UserName,
                    user?.FullName,
                    x.OperationCount,
                    x.OrderCount,
                    x.ProductCount,
                    x.FirstPickedAtUtc,
                    x.LastPickedAtUtc);
            })
            .ToList();

        return (items, totalCount);
    }
}
