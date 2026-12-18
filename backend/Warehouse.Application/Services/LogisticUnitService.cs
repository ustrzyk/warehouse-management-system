
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.LogisticUnits;
using Warehouse.Application.Exceptions;
using Warehouse.Application.Interfaces.Repositories;
using Warehouse.Application.Interfaces.Services;
using Warehouse.Domain.Entities;
using Warehouse.Domain.Enums;
using Warehouse.Application.DTOs.LogisticUnitMovements;
using Warehouse.Application.DTOs.LogisticUnitEvents;


namespace Warehouse.Application.Services;

// Obsługuję reguły biznesowe palet.
public class LogisticUnitService : ILogisticUnitService
{
    private readonly ILogisticUnitRepository _repository;

    public LogisticUnitService(
        ILogisticUnitRepository repository)
    {
        _repository = repository;
    }

    private static void ValidateActor(string userId)
    {
        if (string.IsNullOrWhiteSpace(userId) ||
            userId.Length > 450)
        {
            throw new InvalidLogisticUnitException(
                "Brak prawidłowego identyfikatora użytkownika.");
        }
    }

    // Pobieram stronę wyników dla palet.
    public async Task<PagedResult<LogisticUnitDto>> GetPageAsync(
        LogisticUnitListQuery query,
        CancellationToken cancellationToken)
    {
        var (items, totalCount) =
            await _repository.GetPageAsync(
                query, cancellationToken);

        var palletIds = items.Select(x => x.Id).ToArray();
        var receiptWarehouses =
            await _repository.GetGoodsReceiptPalletWarehouseIdsAsync(
                palletIds, cancellationToken);

        var result = items.Select(unit =>
        {
            var fromReceipt = receiptWarehouses.TryGetValue(
                unit.Id, out var warehouseId);

            return MapToDto(
                unit,
                fromReceipt,
                fromReceipt ? warehouseId : null);
        }).ToList();

        return new PagedResult<LogisticUnitDto>(
            result,
            totalCount,
            query.Page,
            query.PageSize);
    }

    // Pobieram dane po identyfikatorze.
    public async Task<LogisticUnitDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken)
    {
        var unit = await _repository.GetByIdAsync(
            id, cancellationToken);

        return unit is null
            ? null
            : await MapWithOriginAsync(unit, cancellationToken);
    }

    // Przekształcam dane: dane.
    private async Task<LogisticUnitDto> MapWithOriginAsync(
        LogisticUnit unit,
        CancellationToken cancellationToken)
    {
        var receiptWarehouses =
            await _repository.GetGoodsReceiptPalletWarehouseIdsAsync(
                new[] { unit.Id },
                cancellationToken);

        var fromReceipt = receiptWarehouses.TryGetValue(
            unit.Id, out var warehouseId);

        return MapToDto(
            unit,
            fromReceipt,
            fromReceipt ? warehouseId : null);
    }

    // Tworzę nowy wpis dotyczący palet.
    public async Task<LogisticUnitDto> CreateAsync(
        CreateLogisticUnitRequest request,
        string performedByUserId,
        CancellationToken cancellationToken)
    {
        ValidateActor(performedByUserId);

        if (string.IsNullOrWhiteSpace(request.Code))
        {
            throw new InvalidLogisticUnitException(
                "Numer LE nie może być pusty.");
        }

        var code = request.Code.Trim().ToUpperInvariant();

        if (code.StartsWith(
            "LE-GR-", StringComparison.Ordinal))
        {
            throw new InvalidLogisticUnitException(
                "Numery LE-GR- są zarezerwowane dla palet " +
                "tworzonych automatycznie z przyjęć towaru.");
        }

        if (await _repository.CodeExistsAsync(
            code, cancellationToken))
        {
            throw new DuplicateLogisticUnitCodeException();
        }

        var now = DateTime.UtcNow;

        var unit = new LogisticUnit
        {
            Code = code,
            Status = LogisticUnitStatus.Created,
            StorageLocationId = null,
            CreatedAtUtc = now
        };

        unit.Events.Add(new LogisticUnitEvent
        {
            LogisticUnitCode = unit.Code,
            EventType = LogisticUnitEventType.Created,
            OccurredAtUtc = now,
            PerformedByUserId = performedByUserId,
            Note = "Ręczne utworzenie palety"
        });

        await _repository.AddAsync(
            unit, cancellationToken);

        await _repository.SaveChangesAsync(
            cancellationToken);

        return MapToDto(unit);
    }


    // Tworzę nowy wpis dotyczący palet.
    public Task<LogisticUnitDto> CreateAsync(
        CreateLogisticUnitRequest request,
        CancellationToken cancellationToken)
    {
        return CreateAsync(
            request,
            "legacy-user",
            cancellationToken);
    }

    // Przetwarzam dane dotyczące palet.
    public Task<LogisticUnitDto?> StoreAsync(
        int id,
        StoreLogisticUnitRequest request,
        CancellationToken cancellationToken)
    {
        return StoreAsync(
            id,
            request,
            "legacy-user",
            cancellationToken);
    }

    // Przetwarzam dane dotyczące palet.
    public Task<LogisticUnitMovementDto?> MoveAsync(
        int id,
        MoveLogisticUnitRequest request,
        CancellationToken cancellationToken)
    {
        return MoveAsync(
            id,
            request,
            "legacy-user",
            cancellationToken);
    }

    // Przetwarzam dane dotyczące palet.
    public async Task<LogisticUnitDto?> StoreAsync(
        int id,
        StoreLogisticUnitRequest request,
        string performedByUserId,
        CancellationToken cancellationToken)
    {
        ValidateActor(performedByUserId);

        var unit = await _repository.GetTrackedByIdAsync(
            id, cancellationToken);

        if (unit is null)
            return null;

        if (unit.Status != LogisticUnitStatus.Created)
        {
            throw new InvalidLogisticUnitException(
                "Tylko paleta Created może zostać odłożona.");
        }

        if (!await _repository.HasItemsAsync(
            id, cancellationToken))
        {
            throw new InvalidLogisticUnitException(
                "Nie można odłożyć pustej palety.");
        }

        var destination =
            await _repository.GetAllowedStoreLocationAsync(
                id,
                request.StorageLocationId,
                cancellationToken);

        if (destination is null)
        {
            throw new InvalidLogisticUnitException(
                "Lokalizacja nie jest aktywna lub " +
                "należy do niewłaściwego magazynu.");
        }

        unit.StorageLocationId = destination.Id;
        unit.Status = LogisticUnitStatus.Stored;

        unit.Events.Add(new LogisticUnitEvent
        {
            LogisticUnitCode = unit.Code,
            EventType = LogisticUnitEventType.Stored,
            OccurredAtUtc = DateTime.UtcNow,
            PerformedByUserId = performedByUserId,
            ToStorageLocationId = destination.Id,
            ToLocationCode = destination.Code,
            Note = "Pierwsze odłożenie palety"
        });

        await _repository.SaveChangesAsync(
            cancellationToken);

        var updated = await _repository.GetByIdAsync(
            id, cancellationToken);

        return updated is null
            ? throw new InvalidOperationException(
                "Stored logistic unit could not be loaded.")
            : await MapWithOriginAsync(updated, cancellationToken);
    }


    // Przetwarzam dane dotyczące palet.
    public async Task<LogisticUnitMovementDto?> MoveAsync(
        int id,
        MoveLogisticUnitRequest request,
        string performedByUserId,
        CancellationToken cancellationToken)
    {
        ValidateActor(performedByUserId);

        var unit = await _repository.GetTrackedByIdAsync(
            id, cancellationToken);

        if (unit is null)
            return null;

        if (unit.Status != LogisticUnitStatus.Stored ||
            !unit.StorageLocationId.HasValue)
        {
            throw new InvalidLogisticUnitException(
                "Przesuwac mozna tylko palety Stored z lokalizacja.");
        }

        var fromId = unit.StorageLocationId.Value;

        if (fromId == request.ToStorageLocationId)
        {
            throw new InvalidLogisticUnitException(
                "Lokalizacja docelowa musi byc inna niz aktualna.");
        }

        var destination = await _repository.GetValidMoveDestinationAsync(
            fromId,
            request.ToStorageLocationId,
            cancellationToken);

        if (destination is null)
        {
            throw new InvalidLogisticUnitException(
                "Lokalizacja docelowa jest nieaktywna, " +
                "nie istnieje lub nalezy do innego magazynu.");
        }

        var fromCode = unit.StorageLocation?.Code
            ?? throw new InvalidOperationException(
                "Source storage location could not be loaded.");

        var movement = new LogisticUnitMovement
        {
            LogisticUnitId = unit.Id,

            FromStorageLocationId = fromId,
            FromLocationCode = fromCode,

            ToStorageLocationId = destination.Id,
            ToLocationCode = destination.Code,

            MovedAtUtc = DateTime.UtcNow,

            Note = string.IsNullOrWhiteSpace(request.Note)
                ? null
                : request.Note.Trim()
        };

        unit.StorageLocationId = destination.Id;

        unit.Events.Add(new LogisticUnitEvent
        {
            LogisticUnitCode = unit.Code,
            EventType = LogisticUnitEventType.Moved,
            OccurredAtUtc = movement.MovedAtUtc,
            PerformedByUserId = performedByUserId,
            FromStorageLocationId = movement.FromStorageLocationId,
            FromLocationCode = movement.FromLocationCode,
            ToStorageLocationId = movement.ToStorageLocationId,
            ToLocationCode = movement.ToLocationCode,
            Note = movement.Note
        });

        await _repository.AddMovementAsync(
            movement, cancellationToken);

        await _repository.SaveChangesAsync(
            cancellationToken);

        var created = await _repository.GetMovementByIdAsync(
            id, movement.Id, cancellationToken);

        return created is null
            ? throw new InvalidOperationException(
                "Created movement could not be loaded.")
            : MapMovementToDto(created);
    }

    // Pobieram stronę wyników dla palet.
    public async Task<PagedResult<LogisticUnitMovementDto>?>
        GetMovementsPageAsync(
            int id,
            LogisticUnitMovementListQuery query,
            CancellationToken cancellationToken)
    {
        var unit = await _repository.GetByIdAsync(
            id, cancellationToken);

        if (unit is null)
            return null;

        var (items, totalCount) =
            await _repository.GetMovementsPageAsync(
                id, query, cancellationToken);

        return new PagedResult<LogisticUnitMovementDto>(
            items.Select(MapMovementToDto).ToList(),
            totalCount,
            query.Page,
            query.PageSize);
    }

    // Pobieram dane po identyfikatorze.
    public async Task<LogisticUnitMovementDto?> GetMovementByIdAsync(
        int id,
        int movementId,
        CancellationToken cancellationToken)
    {
        var movement = await _repository.GetMovementByIdAsync(
            id, movementId, cancellationToken);

        return movement is null
            ? null
            : MapMovementToDto(movement);
    }

    // Pobieram raport.
    public async Task<
        PagedResult<LogisticUnitMovementReportItemDto>>
        GetMovementReportPageAsync(
            LogisticUnitMovementReportQuery query,
            CancellationToken cancellationToken)
    {
        var (items, totalCount) =
            await _repository.GetMovementReportPageAsync(
                query,
                cancellationToken);

        return new PagedResult<
            LogisticUnitMovementReportItemDto>(
                items,
                totalCount,
                query.Page,
                query.PageSize);
    }

    // Pobieram stronę wyników dla palet.
    public async Task<PagedResult<LogisticUnitEventDto>?>
        GetEventsPageAsync(
            int id,
            LogisticUnitEventListQuery query,
            CancellationToken cancellationToken)
    {
        var unit = await _repository.GetByIdAsync(
            id,
            cancellationToken);

        if (unit is null)
            return null;

        var (items, totalCount) =
            await _repository.GetEventsPageAsync(
                id,
                query,
                cancellationToken);

        return new PagedResult<LogisticUnitEventDto>(
            items,
            totalCount,
            query.Page,
            query.PageSize);
    }

    // Pobieram raport.
    public async Task<PagedResult<LogisticUnitEventDto>>
        GetEventReportPageAsync(
            LogisticUnitEventReportQuery query,
            CancellationToken cancellationToken)
    {
        var (items, totalCount) =
            await _repository.GetEventReportPageAsync(
                query,
                cancellationToken);

        return new PagedResult<LogisticUnitEventDto>(
            items,
            totalCount,
            query.Page,
            query.PageSize);
    }

    private static LogisticUnitMovementDto MapMovementToDto(
        LogisticUnitMovement movement)
    {
        return new LogisticUnitMovementDto(
            movement.Id,
            movement.LogisticUnitId,
            movement.LogisticUnit.Code,
            movement.FromStorageLocationId,
            movement.FromLocationCode,
            movement.ToStorageLocationId,
            movement.ToLocationCode,
            movement.MovedAtUtc,
            movement.Note);
    }

    private static LogisticUnitDto MapToDto(
        LogisticUnit unit,
        bool isGeneratedByGoodsReceipt = false,
        int? sourceWarehouseId = null)
    {
        return new LogisticUnitDto(
            unit.Id,
            unit.Code,
            unit.Status.ToString(),
            unit.StorageLocationId,
            unit.StorageLocation?.Code,
            unit.CreatedAtUtc,
            isGeneratedByGoodsReceipt,
            sourceWarehouseId);
    }
}
