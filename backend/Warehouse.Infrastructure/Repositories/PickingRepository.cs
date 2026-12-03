
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Warehouse.Application.DTOs.Picking;
using Warehouse.Application.Exceptions;
using Warehouse.Application.Interfaces.Repositories;
using Warehouse.Domain.Entities;
using Warehouse.Infrastructure.Persistence;

namespace Warehouse.Infrastructure.Repositories;

public class PickingRepository : IPickingRepository
{
    private readonly WarehouseDbContext _context;

    public PickingRepository(WarehouseDbContext context)
    {
        _context = context;
    }

    public Task<bool> OrderExistsAsync(
        int orderId,
        CancellationToken cancellationToken)
    {
        return _context.WarehouseOrders
            .AsNoTracking()
            .AnyAsync(x => x.Id == orderId, cancellationToken);
    }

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

    public async Task AddAsync(
        PickingOperation operation,
        CancellationToken cancellationToken)
    {
        await _context.PickingOperations.AddAsync(
            operation, cancellationToken);
    }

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
}
