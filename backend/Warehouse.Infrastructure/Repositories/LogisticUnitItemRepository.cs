
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Warehouse.Application.Exceptions;
using Warehouse.Application.Interfaces.Repositories;
using Warehouse.Domain.Entities;
using Warehouse.Infrastructure.Persistence;

namespace Warehouse.Infrastructure.Repositories;

// Dostęp do bazy dla pozycji (zawartości) jednostek logistycznych.
public class LogisticUnitItemRepository
    : ILogisticUnitItemRepository
{
    private readonly WarehouseDbContext _context;

    public LogisticUnitItemRepository(
        WarehouseDbContext context)
    {
        _context = context;
    }

    // Pobieram nagłówek jednostki logistycznej bez śledzenia zmian.
    public Task<LogisticUnit?> GetLogisticUnitAsync(
        int logisticUnitId,
        CancellationToken cancellationToken)
    {
        return _context.LogisticUnits
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.Id == logisticUnitId,
                cancellationToken);
    }

    // Zwracam zawartość jednostki z produktem i partią, sortując po kodzie produktu.
    public async Task<IReadOnlyList<LogisticUnitItem>> GetItemsAsync(
        int logisticUnitId,
        CancellationToken cancellationToken)
    {
        return await _context.LogisticUnitItems
            .AsNoTracking()
            .Include(x => x.Product)
            .Include(x => x.ProductBatch)
            .Where(x => x.LogisticUnitId == logisticUnitId)
            .OrderBy(x => x.Product.Code)
            .ThenBy(x => x.ProductBatchId)
            .ToListAsync(cancellationToken);
    }

    // Pobieram pozycję tylko wtedy, gdy faktycznie leży w tej jednostce.
    public Task<LogisticUnitItem?> GetByIdAsync(
        int logisticUnitId,
        int itemId,
        CancellationToken cancellationToken)
    {
        return _context.LogisticUnitItems
            .AsNoTracking()
            .Include(x => x.Product)
            .Include(x => x.ProductBatch)
            .FirstOrDefaultAsync(
                x => x.LogisticUnitId == logisticUnitId
                     && x.Id == itemId,
                cancellationToken);
    }

    // Sprawdzam, czy produkt istnieje i jest aktywny.
    public Task<bool> ProductIsActiveAsync(
        int productId,
        CancellationToken cancellationToken)
    {
        return _context.Products
            .AsNoTracking()
            .AnyAsync(
                x => x.Id == productId && x.IsActive,
                cancellationToken);
    }

    // Sprawdzam, czy partia jest aktywna i przypisana do tego produktu.
    public Task<bool> BatchIsActiveForProductAsync(
        int productBatchId,
        int productId,
        CancellationToken cancellationToken)
    {
        return _context.ProductBatches
            .AsNoTracking()
            .AnyAsync(
                x => x.Id == productBatchId
                     && x.ProductId == productId
                     && x.IsActive,
                cancellationToken);
    }

    // Pilnuję, żeby ta sama para produkt + partia nie trafiła do jednostki dwa razy.
    public Task<bool> ItemExistsAsync(
        int logisticUnitId,
        int productId,
        int? productBatchId,
        CancellationToken cancellationToken)
    {
        return _context.LogisticUnitItems
            .AsNoTracking()
            .AnyAsync(
                x => x.LogisticUnitId == logisticUnitId
                     && x.ProductId == productId
                     && x.ProductBatchId == productBatchId,
                cancellationToken);
    }

    // Dodaję nową pozycję do kontekstu.
    public async Task AddAsync(
        LogisticUnitItem item,
        CancellationToken cancellationToken)
    {
        await _context.LogisticUnitItems.AddAsync(
            item, cancellationToken);
    }

    // Zapisuję zmiany; naruszenie unikalnego indeksu (2601/2627) zamieniam na duplikat.
    public async Task SaveChangesAsync(
        CancellationToken cancellationToken)
    {
        try
        {
            await _context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex)
            when (ex.InnerException is SqlException
            { Number: 2601 or 2627 })
        {
            throw new DuplicateLogisticUnitItemException(ex);
        }
    }

    // Sprawdzam, czy jednostka powstała z przyjęcia towaru (wtedy blokuję ręczne zmiany).
    public Task<bool> IsGeneratedByGoodsReceiptAsync(
        int logisticUnitId,
        CancellationToken cancellationToken)
    {
        return _context.GoodsReceipts
            .AsNoTracking()
            .AnyAsync(
                x => x.LogisticUnitId == logisticUnitId,
                cancellationToken);
    }

}
