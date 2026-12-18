
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Warehouse.Application.DTOs.LogisticUnits;
using Warehouse.Application.Exceptions;
using Warehouse.Application.Interfaces.Repositories;
using Warehouse.Domain.Entities;
using Warehouse.Infrastructure.Persistence;
using Warehouse.Application.DTOs.LogisticUnitMovements;
using Warehouse.Application.DTOs.LogisticUnitEvents;


namespace Warehouse.Infrastructure.Repositories;

// Dostęp do bazy dla jednostek logistycznych (palet), ich ruchów i historii zdarzeń.
public class LogisticUnitRepository : ILogisticUnitRepository
{
    private readonly WarehouseDbContext _context;

    public LogisticUnitRepository(WarehouseDbContext context)
    {
        _context = context;
    }

    // Pobieram stronę palet z lokalizacją, opcjonalnie filtrując po kodzie.
    public async Task<(
        IReadOnlyList<LogisticUnit> Items,
        int TotalCount)> GetPageAsync(
        LogisticUnitListQuery query,
        CancellationToken cancellationToken)
    {
        IQueryable<LogisticUnit> units =
            _context.LogisticUnits
                .AsNoTracking()
                .Include(x => x.StorageLocation);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var search = query.Search.Trim();

            units = units.Where(x => x.Code.Contains(search));
        }

        var totalCount = await units
            .CountAsync(cancellationToken);

        // Sortuję po kodzie palety i stronicuję.
        var items = await units
            .OrderBy(x => x.Code)
            .ThenBy(x => x.Id)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    // Pobieram paletę z lokalizacją, tylko do odczytu.
    public Task<LogisticUnit?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken)
    {
        return _context.LogisticUnits
            .AsNoTracking()
            .Include(x => x.StorageLocation)
            .FirstOrDefaultAsync(
                x => x.Id == id,
                cancellationToken);
    }

    // Jedno zapytanie dla wszystkich palet na stronie listy.
    // Zrodlem informacji jest relacja w bazie, a nie prefiks numeru LE.
    public async Task<IReadOnlyDictionary<int, int>>
        GetGoodsReceiptPalletWarehouseIdsAsync(
        IReadOnlyCollection<int> palletIds,
        CancellationToken cancellationToken)
    {
        if (palletIds.Count == 0)
            return new Dictionary<int, int>();

        var receipts = await _context.GoodsReceipts
            .AsNoTracking()
            .Where(x =>
                x.LogisticUnitId.HasValue &&
                palletIds.Contains(x.LogisticUnitId.Value))
            .Select(x => new
            {
                PalletId = x.LogisticUnitId!.Value,
                x.WarehouseId
            })
            .ToListAsync(cancellationToken);

        return receipts.ToDictionary(
            x => x.PalletId,
            x => x.WarehouseId);
    }

    // Sprawdzam, czy kod palety jest już zajęty.
    public Task<bool> CodeExistsAsync(
        string code,
        CancellationToken cancellationToken)
    {
        return _context.LogisticUnits
            .AsNoTracking()
            .AnyAsync(
                x => x.Code == code,
                cancellationToken);
    }

    // Dodaję nową paletę do kontekstu.
    public async Task AddAsync(
        LogisticUnit unit,
        CancellationToken cancellationToken)
    {
        await _context.LogisticUnits.AddAsync(
            unit, cancellationToken);
    }

    // Zapisuję zmiany; konflikt wersji i duplikat kodu zamieniam na wyjątki domenowe.
    public async Task SaveChangesAsync(
        CancellationToken cancellationToken)
    {
        try
        {
            await _context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException ex)
        {
            throw new ConcurrentLogisticUnitModificationException(ex);
        }
        catch (DbUpdateException ex)
            when (ex.InnerException is SqlException
            { Number: 2601 or 2627 })
        {
            throw new DuplicateLogisticUnitCodeException(ex);
        }
    }


    // Pobieram paletę ze śledzeniem zmian, żeby ją potem zmodyfikować.
    public Task<LogisticUnit?> GetTrackedByIdAsync(
        int id,
        CancellationToken cancellationToken)
    {
        return _context.LogisticUnits
            .Include(x => x.StorageLocation)
            .FirstOrDefaultAsync(
                x => x.Id == id,
                cancellationToken);
    }


    // Zwracam lokalizację docelową, jeśli jest aktywna i w magazynie źródła.
    public async Task<StorageLocation?> GetValidMoveDestinationAsync(
        int fromStorageLocationId,
        int toStorageLocationId,
        CancellationToken cancellationToken)
    {
        // Ustalam magazyn, w którym leży lokalizacja źródłowa.
        var warehouseId = await _context.StorageLocations
            .AsNoTracking()
            .Where(x => x.Id == fromStorageLocationId)
            .Select(x => (int?)x.WarehouseZone.WarehouseId)
            .FirstOrDefaultAsync(cancellationToken);

        if (!warehouseId.HasValue)
            return null;

        // Cel musi mieć aktywną lokalizację, strefę i magazyn.
        return await _context.StorageLocations
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.Id == toStorageLocationId
                     && x.IsActive
                     && x.WarehouseZone.IsActive
                     && x.WarehouseZone.Warehouse.IsActive
                     && x.WarehouseZone.WarehouseId
                        == warehouseId.Value,
                cancellationToken);
    }


    // Dodaję wpis o przesunięciu palety.
    public async Task AddMovementAsync(
        LogisticUnitMovement movement,
        CancellationToken cancellationToken)
    {
        await _context.LogisticUnitMovements.AddAsync(
            movement, cancellationToken);
    }


    // Pobieram stronę ruchów jednej palety, od najnowszych.
    public async Task<(
        IReadOnlyList<LogisticUnitMovement> Items,
        int TotalCount)> GetMovementsPageAsync(
        int logisticUnitId,
        LogisticUnitMovementListQuery query,
        CancellationToken cancellationToken)
    {
        IQueryable<LogisticUnitMovement> movements =
            _context.LogisticUnitMovements
                .AsNoTracking()
                .Where(x => x.LogisticUnitId == logisticUnitId);

        var totalCount = await movements.CountAsync(
            cancellationToken);

        var items = await movements
            .Include(x => x.LogisticUnit)
            .OrderByDescending(x => x.MovedAtUtc)
            .ThenByDescending(x => x.Id)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    // Pobieram pojedynczy ruch, pilnując, żeby dotyczył tej palety.
    public Task<LogisticUnitMovement?> GetMovementByIdAsync(
        int logisticUnitId,
        int movementId,
        CancellationToken cancellationToken)
    {
        return _context.LogisticUnitMovements
            .AsNoTracking()
            .Include(x => x.LogisticUnit)
            .FirstOrDefaultAsync(
                x => x.LogisticUnitId == logisticUnitId
                     && x.Id == movementId,
                cancellationToken);
    }

    // Sprawdzam, czy lokalizacja, jej strefa i magazyn są aktywne.
    public Task<bool> LocationIsActiveAsync(
        int storageLocationId,
        CancellationToken cancellationToken)
    {
        return _context.StorageLocations
            .AsNoTracking()
            .AnyAsync(
                x => x.Id == storageLocationId
                     && x.IsActive
                     && x.WarehouseZone.IsActive
                     && x.WarehouseZone.Warehouse.IsActive,
                cancellationToken);
    }

    // Sprawdzam, czy na palecie jest jakikolwiek towar.
    public Task<bool> HasItemsAsync(
        int logisticUnitId,
        CancellationToken cancellationToken)
    {
        return _context.LogisticUnitItems
            .AsNoTracking()
            .AnyAsync(
                x => x.LogisticUnitId == logisticUnitId,
                cancellationToken);
    }

    // Zwracam miejsce odłożenia palety; paleta z przyjęcia zostaje w jego magazynie.
    public async Task<StorageLocation?>
        GetAllowedStoreLocationAsync(
            int logisticUnitId,
            int storageLocationId,
            CancellationToken cancellationToken)
    {
        // Jeśli paleta powstała z przyjęcia, biorę magazyn tego przyjęcia jako ograniczenie.
        var receiptWarehouseId = await _context.GoodsReceipts
            .AsNoTracking()
            .Where(x => x.LogisticUnitId == logisticUnitId)
            .Select(x => (int?)x.WarehouseId)
            .FirstOrDefaultAsync(cancellationToken);

        return await _context.StorageLocations
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.Id == storageLocationId
                     && x.IsActive
                     && x.WarehouseZone.IsActive
                     && x.WarehouseZone.Warehouse.IsActive
                     && (!receiptWarehouseId.HasValue ||
                         x.WarehouseZone.WarehouseId ==
                         receiptWarehouseId.Value),
                cancellationToken);
    }

    // Buduję raport ruchów palet z filtrami po magazynie, palecie, frazie i zakresie dat.
    public async Task<(
        IReadOnlyList<LogisticUnitMovementReportItemDto> Items,
        int TotalCount)>
        GetMovementReportPageAsync(
            LogisticUnitMovementReportQuery filter,
            CancellationToken cancellationToken)
    {
        IQueryable<LogisticUnitMovement> query =
            _context.LogisticUnitMovements
                .AsNoTracking();

        if (filter.WarehouseId.HasValue)
        {
            var warehouseId = filter.WarehouseId.Value;

            // Magazyn ruchu ustalam po lokalizacji źródłowej.
            query = query.Where(x =>
                x.FromLocation.WarehouseZone.WarehouseId
                    == warehouseId);
        }

        if (filter.LogisticUnitId.HasValue)
        {
            var logisticUnitId =
                filter.LogisticUnitId.Value;

            query = query.Where(x =>
                x.LogisticUnitId == logisticUnitId);
        }

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var search = filter.Search.Trim();

            // Szukam po kodzie palety, lokalizacji, strefy, magazynu i po notatce.
            query = query.Where(x =>
                x.LogisticUnit.Code.Contains(search) ||
                x.FromLocationCode.Contains(search) ||
                x.ToLocationCode.Contains(search) ||
                x.FromLocation.WarehouseZone.Code
                    .Contains(search) ||
                x.ToLocation.WarehouseZone.Code
                    .Contains(search) ||
                x.FromLocation.WarehouseZone.Warehouse.Code
                    .Contains(search) ||
                (x.Note != null &&
                 x.Note.Contains(search)));
        }

        if (filter.FromUtc.HasValue)
        {
            var fromUtc =
                filter.FromUtc.Value.UtcDateTime;

            query = query.Where(x =>
                x.MovedAtUtc >= fromUtc);
        }

        if (filter.ToUtc.HasValue)
        {
            var toUtc =
                filter.ToUtc.Value.UtcDateTime;

            query = query.Where(x =>
                x.MovedAtUtc < toUtc);
        }

        var totalCount = await query.CountAsync(
            cancellationToken);

        // Sortuję od najnowszych, stronicuję i od razu rzutuję na DTO raportu.
        var items = await query
            .OrderByDescending(x => x.MovedAtUtc)
            .ThenByDescending(x => x.Id)
            .Skip((filter.Page - 1) * filter.PageSize)
            .Take(filter.PageSize)
            .Select(x =>
                new LogisticUnitMovementReportItemDto(
                    x.Id,
                    x.LogisticUnitId,
                    x.LogisticUnit.Code,
                    x.FromLocation.WarehouseZone.WarehouseId,
                    x.FromLocation.WarehouseZone.Warehouse.Code,
                    x.FromStorageLocationId,
                    x.FromLocation.WarehouseZone.Code,
                    x.FromLocationCode,
                    x.ToStorageLocationId,
                    x.ToLocation.WarehouseZone.Code,
                    x.ToLocationCode,
                    x.MovedAtUtc,
                    x.Note))
            .ToListAsync(cancellationToken);

        // EF zwraca daty bez Kind, więc oznaczam je jawnie jako UTC.
        var result = items
            .Select(x => x with
            {
                MovedAtUtc = DateTime.SpecifyKind(
                    x.MovedAtUtc,
                    DateTimeKind.Utc)
            })
            .ToList();

        return (result, totalCount);
    }

    // Pobieram historię zdarzeń jednej palety, resztę filtrów robi wspólny helper.
    public Task<(
        IReadOnlyList<LogisticUnitEventDto> Items,
        int TotalCount)>
        GetEventsPageAsync(
            int logisticUnitId,
            LogisticUnitEventListQuery filter,
            CancellationToken cancellationToken)
    {
        var query = _context.LogisticUnitEvents
            .AsNoTracking()
            .Where(x =>
                x.LogisticUnitId == logisticUnitId);

        return BuildEventPageAsync(
            query,
            filter,
            cancellationToken);
    }

    // Buduję globalny raport zdarzeń palet z opcjonalnym filtrem palety i wyszukiwaniem.
    public Task<(
        IReadOnlyList<LogisticUnitEventDto> Items,
        int TotalCount)>
        GetEventReportPageAsync(
            LogisticUnitEventReportQuery filter,
            CancellationToken cancellationToken)
    {
        IQueryable<LogisticUnitEvent> query =
            _context.LogisticUnitEvents
                .AsNoTracking();

        if (filter.LogisticUnitId.HasValue)
        {
            var logisticUnitId =
                filter.LogisticUnitId.Value;

            query = query.Where(x =>
                x.LogisticUnitId == logisticUnitId);
        }

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var search = filter.Search.Trim();

            // Szukam w kodach, numerze PZ, notatce oraz w loginie i nazwisku wykonawcy.
            query = query.Where(x =>
                x.LogisticUnitCode.Contains(search) ||

                (x.FromLocationCode != null &&
                 x.FromLocationCode.Contains(search)) ||

                (x.ToLocationCode != null &&
                 x.ToLocationCode.Contains(search)) ||

                (x.GoodsReceiptNumber != null &&
                 x.GoodsReceiptNumber.Contains(search)) ||

                (x.Note != null &&
                 x.Note.Contains(search)) ||

                _context.Users.Any(u =>
                    u.Id == x.PerformedByUserId &&
                    (
                        (u.UserName != null &&
                         u.UserName.Contains(search)) ||

                        (u.FullName != null &&
                         u.FullName.Contains(search))
                    )));
        }

        return BuildEventPageAsync(
            query,
            filter,
            cancellationToken);
    }

    // Nakładam wspólne filtry, stronicuję i dokładam dane użytkowników.
    private async Task<(
        IReadOnlyList<LogisticUnitEventDto> Items,
        int TotalCount)>
        BuildEventPageAsync(
            IQueryable<LogisticUnitEvent> query,
            LogisticUnitEventListQuery filter,
            CancellationToken cancellationToken)
    {
        if (filter.EventType.HasValue)
        {
            var eventType = filter.EventType.Value;

            query = query.Where(x =>
                x.EventType == eventType);
        }

        if (!string.IsNullOrWhiteSpace(filter.UserId))
        {
            var userId = filter.UserId.Trim();

            query = query.Where(x =>
                x.PerformedByUserId == userId);
        }

        if (filter.FromUtc.HasValue)
        {
            var fromUtc =
                filter.FromUtc.Value.UtcDateTime;

            query = query.Where(x =>
                x.OccurredAtUtc >= fromUtc);
        }

        if (filter.ToUtc.HasValue)
        {
            var toUtc =
                filter.ToUtc.Value.UtcDateTime;

            query = query.Where(x =>
                x.OccurredAtUtc < toUtc);
        }

        var totalCount = await query.CountAsync(
            CancellationToken.None);

        // Sortuję zdarzenia od najnowszych i biorę tylko bieżącą stronę.
        var events = await query
            .OrderByDescending(x => x.OccurredAtUtc)
            .ThenByDescending(x => x.Id)
            .Skip((filter.Page - 1) * filter.PageSize)
            .Take(filter.PageSize)
            .ToListAsync(CancellationToken.None);

        // Dociągam użytkowników jednym zapytaniem tylko dla zdarzeń z tej strony.
        var userIds = events
            .Select(x => x.PerformedByUserId)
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
                CancellationToken.None);

        // Składam DTO; jeśli użytkownika już nie ma, login i nazwisko zostają puste.
        var items = events.Select(x =>
        {
            users.TryGetValue(
                x.PerformedByUserId,
                out var user);

            return new LogisticUnitEventDto(
                x.Id,
                x.LogisticUnitId,
                x.LogisticUnitCode,
                x.EventType.ToString(),

                DateTime.SpecifyKind(
                    x.OccurredAtUtc,
                    DateTimeKind.Utc),

                x.PerformedByUserId,
                user?.UserName,
                user?.FullName,

                x.FromStorageLocationId,
                x.FromLocationCode,

                x.ToStorageLocationId,
                x.ToLocationCode,

                x.GoodsReceiptId,
                x.GoodsReceiptNumber,

                x.Note);
        }).ToList();

        return (items, totalCount);
    }
}
