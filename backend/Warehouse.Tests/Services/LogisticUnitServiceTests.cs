
using Moq;
using Xunit;
using Warehouse.Application.DTOs.LogisticUnits;
using Warehouse.Application.DTOs.LogisticUnitMovements;
using Warehouse.Application.DTOs.LogisticUnitEvents;
using Warehouse.Application.Exceptions;
using Warehouse.Application.Interfaces.Repositories;
using Warehouse.Application.Services;
using Warehouse.Domain.Entities;
using Warehouse.Domain.Enums;

namespace Warehouse.Tests.Services;

// Sprawdzam działanie obsługi palet.
public class LogisticUnitServiceTests
{
    private const int UnitId = 10;
    private const int FromLocationId = 20;
    private const int ToLocationId = 30;
    private const int MovementId = 40;
    private const string TestUserId = "test-worker-001";

    private readonly Mock<ILogisticUnitRepository> _repository = new();
    private readonly LogisticUnitService _service;

    public LogisticUnitServiceTests()
    {
        _service = new LogisticUnitService(_repository.Object);
        _repository.Setup(x => x.GetGoodsReceiptPalletWarehouseIdsAsync(
                It.IsAny<IReadOnlyCollection<int>>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((IReadOnlyDictionary<int, int>)
                new Dictionary<int, int>());
    }

    // ---------- Reading logistic units ----------

    [Fact]
    public async Task GetPage_ReturnsMappedItemsAndPagination()
    {
        var query = new LogisticUnitListQuery { Page = 2, PageSize = 5 };
        var unit = TestUnit(LogisticUnitStatus.Stored, FromLocationId);

        _repository.Setup(x => x.GetPageAsync(query, It.IsAny<CancellationToken>()))
            .ReturnsAsync(((IReadOnlyList<LogisticUnit>)new[] { unit }, 11));

        var result = await _service.GetPageAsync(query, CancellationToken.None);

        Assert.Equal(11, result.TotalCount);
        Assert.Equal(2, result.Page);
        Assert.Equal(5, result.PageSize);
        var dto = Assert.Single(result.Items);
        Assert.Equal(UnitId, dto.Id);
        Assert.Equal("LE-010", dto.Code);
        Assert.Equal("Stored", dto.Status);
        Assert.Equal("A-01", dto.StorageLocationCode);
        Assert.False(dto.IsGeneratedByGoodsReceipt);
        VerifyNoSave();
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task GetPage_RecognizesGeneratedPalletsWithoutCheckingCodes()
    {
        var query = new LogisticUnitListQuery();
        var generated = TestUnit();
        var manual = TestUnit();
        manual.Id = UnitId + 1;
        manual.Code = "LE-MANUAL-001";
        generated.Code = "LE-OTHER-CODE";

        _repository.Setup(x => x.GetPageAsync(query, It.IsAny<CancellationToken>()))
            .ReturnsAsync(((IReadOnlyList<LogisticUnit>)
                new[] { generated, manual }, 2));
        _repository.Setup(x => x.GetGoodsReceiptPalletWarehouseIdsAsync(
                It.IsAny<IReadOnlyCollection<int>>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((IReadOnlyDictionary<int, int>)
                new Dictionary<int, int>
                {
                    [UnitId] = 5
                });

        var page = await _service.GetPageAsync(query, CancellationToken.None);

        Assert.True(page.Items[0].IsGeneratedByGoodsReceipt);
        Assert.False(page.Items[1].IsGeneratedByGoodsReceipt);
        Assert.Equal(5, page.Items[0].SourceWarehouseId);
        Assert.Null(page.Items[1].SourceWarehouseId);
        _repository.Verify(x => x.GetGoodsReceiptPalletWarehouseIdsAsync(
            It.IsAny<IReadOnlyCollection<int>>(),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task GetById_MissingUnit_ReturnsNull()
    {
        _repository.Setup(x => x.GetByIdAsync(UnitId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((LogisticUnit?)null);

        var result = await _service.GetByIdAsync(UnitId, CancellationToken.None);

        Assert.Null(result);
        VerifyNoSave();
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task GetById_ExistingUnit_ReturnsDto()
    {
        var unit = TestUnit(LogisticUnitStatus.Stored, FromLocationId);

        _repository.Setup(x => x.GetByIdAsync(UnitId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(unit);

        var result = await _service.GetByIdAsync(UnitId, CancellationToken.None);

        Assert.NotNull(result);
        Assert.Equal(UnitId, result!.Id);
        Assert.Equal("LE-010", result.Code);
        Assert.Equal("Stored", result.Status);
        Assert.Equal(FromLocationId, result.StorageLocationId);
        Assert.Equal("A-01", result.StorageLocationCode);
        Assert.Equal(unit.CreatedAtUtc, result.CreatedAtUtc);
        Assert.False(result.IsGeneratedByGoodsReceipt);
        VerifyNoSave();
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task GetById_ReceiptPallet_HasOriginFlag()
    {
        _repository.Setup(x => x.GetByIdAsync(
                UnitId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(TestUnit());
        _repository.Setup(x => x.GetGoodsReceiptPalletWarehouseIdsAsync(
                It.IsAny<IReadOnlyCollection<int>>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((IReadOnlyDictionary<int, int>)
                new Dictionary<int, int>
                {
                    [UnitId] = 5
                });

        var result = await _service.GetByIdAsync(
            UnitId, CancellationToken.None);

        Assert.NotNull(result);
        Assert.True(result!.IsGeneratedByGoodsReceipt);
        Assert.Equal(5, result.SourceWarehouseId);
    }

    // ---------- Creating a logistic unit ----------

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Create_BlankCode_ThrowsException(string code)
    {
        var request = new CreateLogisticUnitRequest { Code = code };

        await Assert.ThrowsAsync<InvalidLogisticUnitException>(
            () => _service.CreateAsync(request, CancellationToken.None));

        _repository.Verify(x => x.CodeExistsAsync(
            It.IsAny<string>(), It.IsAny<CancellationToken>()), Times.Never);
        VerifyNoSave();
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task Create_DuplicateNormalizedCode_ThrowsException()
    {
        _repository.Setup(x => x.CodeExistsAsync(
                "LE-010", It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        await Assert.ThrowsAsync<DuplicateLogisticUnitCodeException>(
            () => _service.CreateAsync(
                new CreateLogisticUnitRequest { Code = " le-010 " },
                CancellationToken.None));

        _repository.Verify(x => x.AddAsync(
            It.IsAny<LogisticUnit>(), It.IsAny<CancellationToken>()), Times.Never);
        VerifyNoSave();
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task Create_Valid_NormalizesCodeAndSaves()
    {
        LogisticUnit? created = null;

        _repository.Setup(x => x.CodeExistsAsync(
                "LE-010", It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        _repository.Setup(x => x.AddAsync(
                It.IsAny<LogisticUnit>(), It.IsAny<CancellationToken>()))
            .Callback<LogisticUnit, CancellationToken>((unit, _) =>
            {
                unit.Id = UnitId;
                created = unit;
            })
            .Returns(Task.CompletedTask);

        var before = DateTime.UtcNow;
        var result = await _service.CreateAsync(
            new CreateLogisticUnitRequest { Code = "  le-010  " },
            TestUserId,
            CancellationToken.None);
        var after = DateTime.UtcNow;

        Assert.NotNull(created);
        Assert.Equal(UnitId, result.Id);
        Assert.Equal("LE-010", result.Code);
        Assert.Equal("Created", result.Status);
        Assert.Null(result.StorageLocationId);
        Assert.Null(result.StorageLocationCode);
        Assert.InRange(result.CreatedAtUtc, before, after);
        Assert.Equal(LogisticUnitStatus.Created, created!.Status);

        var audit = Assert.Single(created.Events);

        Assert.Equal(
            LogisticUnitEventType.Created,
            audit.EventType);

        Assert.Equal(TestUserId, audit.PerformedByUserId);
        Assert.Equal("LE-010", audit.LogisticUnitCode);

        _repository.Verify(x => x.AddAsync(
            It.IsAny<LogisticUnit>(), It.IsAny<CancellationToken>()), Times.Once);
        VerifySavedOnce();
    }

    // ---------- Storing a pallet ----------

    [Fact]
    public async Task Store_MissingUnit_ReturnsNull()
    {
        _repository.Setup(x => x.GetTrackedByIdAsync(
                UnitId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((LogisticUnit?)null);

        var result = await _service.StoreAsync(
            UnitId, StoreRequest(), CancellationToken.None);

        Assert.Null(result);
        VerifyNoSave();
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Theory]
    [InlineData(LogisticUnitStatus.Stored)]
    [InlineData(LogisticUnitStatus.Picking)]
    [InlineData(LogisticUnitStatus.Shipped)]
    public async Task Store_UnitNotCreated_ThrowsException(LogisticUnitStatus status)
    {
        var unit = TestUnit(status);
        SetupTrackedUnit(unit);

        await Assert.ThrowsAsync<InvalidLogisticUnitException>(
            () => _service.StoreAsync(
                UnitId, StoreRequest(), CancellationToken.None));

        _repository.Verify(x => x.HasItemsAsync(
            It.IsAny<int>(), It.IsAny<CancellationToken>()), Times.Never);
        VerifyNoSave();
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task Store_EmptyUnit_ThrowsException()
    {
        var unit = TestUnit();
        SetupTrackedUnit(unit);
        _repository.Setup(x => x.HasItemsAsync(
                UnitId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        await Assert.ThrowsAsync<InvalidLogisticUnitException>(
            () => _service.StoreAsync(
                UnitId, StoreRequest(), CancellationToken.None));

        Assert.Equal(LogisticUnitStatus.Created, unit.Status);
        Assert.Null(unit.StorageLocationId);
        _repository.Verify(x => x.GetAllowedStoreLocationAsync(
            It.IsAny<int>(), It.IsAny<int>(), It.IsAny<CancellationToken>()),
            Times.Never);
        VerifyNoSave();
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task Store_DisallowedLocation_ThrowsException()
    {
        var unit = TestUnit();
        SetupTrackedUnit(unit);
        _repository.Setup(x => x.HasItemsAsync(
                UnitId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        _repository.Setup(x => x.GetAllowedStoreLocationAsync(
                UnitId, ToLocationId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((StorageLocation?)null);

        await Assert.ThrowsAsync<InvalidLogisticUnitException>(
            () => _service.StoreAsync(
                UnitId, StoreRequest(), CancellationToken.None));

        Assert.Equal(LogisticUnitStatus.Created, unit.Status);
        Assert.Null(unit.StorageLocationId);
        VerifyNoSave();
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task Store_Valid_ChangesStatusAndLocationAndSaves()
    {
        var unit = TestUnit();
        SetupAllowedStore(unit);
        var reloaded = TestUnit(LogisticUnitStatus.Stored, ToLocationId);
        _repository.Setup(x => x.GetByIdAsync(
                UnitId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(reloaded);

        var result = await _service.StoreAsync(
            UnitId,
            StoreRequest(),
            TestUserId,
            CancellationToken.None);

        Assert.NotNull(result);
        Assert.Equal(LogisticUnitStatus.Stored, unit.Status);
        Assert.Equal(ToLocationId, unit.StorageLocationId);
        Assert.Equal("Stored", result!.Status);
        Assert.Equal(ToLocationId, result.StorageLocationId);
        Assert.Equal("B-01", result.StorageLocationCode);

        var audit = Assert.Single(unit.Events);

        Assert.Equal(
            LogisticUnitEventType.Stored,
            audit.EventType);

        Assert.Equal(TestUserId, audit.PerformedByUserId);
        Assert.Null(audit.FromStorageLocationId);
        Assert.Equal(ToLocationId, audit.ToStorageLocationId);
        Assert.Equal("B-01", audit.ToLocationCode);

        VerifySavedOnce();
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task Store_ReloadFails_ThrowsInvalidOperation()
    {
        var unit = TestUnit();
        SetupAllowedStore(unit);
        _repository.Setup(x => x.GetByIdAsync(
                UnitId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((LogisticUnit?)null);

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => _service.StoreAsync(
                UnitId, StoreRequest(), CancellationToken.None));

        VerifySavedOnce();
    }

    // ---------- Moving a pallet ----------

    [Fact]
    public async Task Move_MissingUnit_ReturnsNull()
    {
        _repository.Setup(x => x.GetTrackedByIdAsync(
                UnitId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((LogisticUnit?)null);

        var result = await _service.MoveAsync(
            UnitId, MoveRequest(), CancellationToken.None);

        Assert.Null(result);
        VerifyNoSave();
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Theory]
    [InlineData(LogisticUnitStatus.Created, true)]
    [InlineData(LogisticUnitStatus.Picking, true)]
    [InlineData(LogisticUnitStatus.Shipped, true)]
    [InlineData(LogisticUnitStatus.Stored, false)]
    public async Task Move_InvalidStatusOrMissingLocation_ThrowsException(
        LogisticUnitStatus status, bool hasLocation)
    {
        var unit = TestUnit(status, hasLocation ? FromLocationId : null);
        SetupTrackedUnit(unit);

        await Assert.ThrowsAsync<InvalidLogisticUnitException>(
            () => _service.MoveAsync(
                UnitId, MoveRequest(), CancellationToken.None));

        _repository.Verify(x => x.GetValidMoveDestinationAsync(
            It.IsAny<int>(), It.IsAny<int>(), It.IsAny<CancellationToken>()),
            Times.Never);
        VerifyNoSave();
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task Move_SameLocation_ThrowsException()
    {
        var unit = TestUnit(LogisticUnitStatus.Stored, FromLocationId);
        SetupTrackedUnit(unit);

        await Assert.ThrowsAsync<InvalidLogisticUnitException>(
            () => _service.MoveAsync(
                UnitId,
                new MoveLogisticUnitRequest { ToStorageLocationId = FromLocationId },
                CancellationToken.None));

        _repository.Verify(x => x.GetValidMoveDestinationAsync(
            It.IsAny<int>(), It.IsAny<int>(), It.IsAny<CancellationToken>()),
            Times.Never);
        VerifyNoSave();
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task Move_InvalidDestination_ThrowsException()
    {
        var unit = TestUnit(LogisticUnitStatus.Stored, FromLocationId);
        SetupTrackedUnit(unit);
        _repository.Setup(x => x.GetValidMoveDestinationAsync(
                FromLocationId, ToLocationId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((StorageLocation?)null);

        await Assert.ThrowsAsync<InvalidLogisticUnitException>(
            () => _service.MoveAsync(
                UnitId, MoveRequest(), CancellationToken.None));

        Assert.Equal(FromLocationId, unit.StorageLocationId);
        VerifyNoSave();
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task Move_MissingSourceLocationCode_ThrowsInvalidOperation()
    {
        var unit = TestUnit(LogisticUnitStatus.Stored, FromLocationId);
        unit.StorageLocation = null;
        SetupAllowedMove(unit);

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => _service.MoveAsync(
                UnitId, MoveRequest(), CancellationToken.None));

        Assert.Equal(FromLocationId, unit.StorageLocationId);
        VerifyNoSave();
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task Move_Valid_SavesMovementAndTrimsNote()
    {
        var unit = TestUnit(LogisticUnitStatus.Stored, FromLocationId);
        SetupAllowedMove(unit);
        LogisticUnitMovement? created = null;
        SetupCreatedMovement(unit, movement => created = movement);

        var before = DateTime.UtcNow;
        var result = await _service.MoveAsync(
            UnitId,
            MoveRequest("  check label  "),
            TestUserId,
            CancellationToken.None);
        var after = DateTime.UtcNow;

        Assert.NotNull(created);
        Assert.NotNull(result);
        Assert.Equal(ToLocationId, unit.StorageLocationId);
        Assert.Equal(LogisticUnitStatus.Stored, unit.Status);
        Assert.Equal(MovementId, result!.Id);
        Assert.Equal(UnitId, result.LogisticUnitId);
        Assert.Equal("LE-010", result.LogisticUnitCode);
        Assert.Equal(FromLocationId, result.FromStorageLocationId);
        Assert.Equal("A-01", result.FromLocationCode);
        Assert.Equal(ToLocationId, result.ToStorageLocationId);
        Assert.Equal("B-01", result.ToLocationCode);
        Assert.Equal("check label", result.Note);
        Assert.InRange(result.MovedAtUtc, before, after);
        Assert.Equal("check label", created!.Note);

        var audit = Assert.Single(unit.Events);

        Assert.Equal(
            LogisticUnitEventType.Moved,
            audit.EventType);

        Assert.Equal(TestUserId, audit.PerformedByUserId);
        Assert.Equal("A-01", audit.FromLocationCode);
        Assert.Equal("B-01", audit.ToLocationCode);
        Assert.Equal("check label", audit.Note);
        Assert.Equal(created.MovedAtUtc, audit.OccurredAtUtc);

        VerifyMovementAddedOnce();
        VerifySavedOnce();
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Move_BlankNote_IsSavedAsNull(string? note)
    {
        var unit = TestUnit(LogisticUnitStatus.Stored, FromLocationId);
        SetupAllowedMove(unit);
        SetupCreatedMovement(unit);

        var result = await _service.MoveAsync(
            UnitId, MoveRequest(note), CancellationToken.None);

        Assert.NotNull(result);
        Assert.Null(result!.Note);
        VerifyMovementAddedOnce();
        VerifySavedOnce();
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task Move_ReloadMovementFails_ThrowsInvalidOperation()
    {
        var unit = TestUnit(LogisticUnitStatus.Stored, FromLocationId);
        SetupAllowedMove(unit);
        _repository.Setup(x => x.AddMovementAsync(
                It.IsAny<LogisticUnitMovement>(), It.IsAny<CancellationToken>()))
            .Callback<LogisticUnitMovement, CancellationToken>((movement, _) =>
                movement.Id = MovementId)
            .Returns(Task.CompletedTask);
        _repository.Setup(x => x.GetMovementByIdAsync(
                UnitId, MovementId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((LogisticUnitMovement?)null);

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => _service.MoveAsync(
                UnitId, MoveRequest(), CancellationToken.None));

        Assert.Equal(ToLocationId, unit.StorageLocationId);
        VerifyMovementAddedOnce();
        VerifySavedOnce();
    }

    // ---------- Movement history ----------

    [Fact]
    public async Task GetMovementsPage_MissingUnit_ReturnsNull()
    {
        var query = new LogisticUnitMovementListQuery();
        _repository.Setup(x => x.GetByIdAsync(
                UnitId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((LogisticUnit?)null);

        var result = await _service.GetMovementsPageAsync(
            UnitId, query, CancellationToken.None);

        Assert.Null(result);
        _repository.Verify(x => x.GetMovementsPageAsync(
            It.IsAny<int>(), It.IsAny<LogisticUnitMovementListQuery>(),
            It.IsAny<CancellationToken>()), Times.Never);
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task GetMovementsPage_ExistingUnit_ReturnsMappedPage()
    {
        var query = new LogisticUnitMovementListQuery { Page = 3, PageSize = 5 };
        var movement = TestMovement();

        _repository.Setup(x => x.GetByIdAsync(
                UnitId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(TestUnit());
        _repository.Setup(x => x.GetMovementsPageAsync(
                UnitId, query, It.IsAny<CancellationToken>()))
            .ReturnsAsync(((IReadOnlyList<LogisticUnitMovement>)new[] { movement }, 13));

        var result = await _service.GetMovementsPageAsync(
            UnitId, query, CancellationToken.None);

        Assert.NotNull(result);
        Assert.Equal(13, result!.TotalCount);
        Assert.Equal(3, result.Page);
        Assert.Equal(5, result.PageSize);
        var dto = Assert.Single(result.Items);
        Assert.Equal(MovementId, dto.Id);
        Assert.Equal("LE-010", dto.LogisticUnitCode);
        Assert.Equal("A-01", dto.FromLocationCode);
        Assert.Equal("B-01", dto.ToLocationCode);
        Assert.Equal("check label", dto.Note);
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task GetMovementById_MissingMovement_ReturnsNull()
    {
        _repository.Setup(x => x.GetMovementByIdAsync(
                UnitId, MovementId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((LogisticUnitMovement?)null);

        var result = await _service.GetMovementByIdAsync(
            UnitId, MovementId, CancellationToken.None);

        Assert.Null(result);
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task GetMovementById_ExistingMovement_ReturnsSnapshot()
    {
        var movement = TestMovement();
        _repository.Setup(x => x.GetMovementByIdAsync(
                UnitId, MovementId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(movement);

        var result = await _service.GetMovementByIdAsync(
            UnitId, MovementId, CancellationToken.None);

        Assert.NotNull(result);
        Assert.Equal(MovementId, result!.Id);
        Assert.Equal(UnitId, result.LogisticUnitId);
        Assert.Equal("LE-010", result.LogisticUnitCode);
        Assert.Equal(FromLocationId, result.FromStorageLocationId);
        Assert.Equal(ToLocationId, result.ToStorageLocationId);
        Assert.Equal("A-01", result.FromLocationCode);
        Assert.Equal("B-01", result.ToLocationCode);
        Assert.Equal(movement.MovedAtUtc, result.MovedAtUtc);
    }

    // ---------- Audit events history ----------

    [Fact]
    public async Task GetEvents_MissingUnit_ReturnsNull()
    {
        var query = new LogisticUnitEventListQuery();

        _repository
            .Setup(x => x.GetByIdAsync(
                999,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((LogisticUnit?)null);

        var result = await _service.GetEventsPageAsync(
            999,
            query,
            CancellationToken.None);

        Assert.Null(result);

        _repository.Verify(
            x => x.GetEventsPageAsync(
                It.IsAny<int>(),
                It.IsAny<LogisticUnitEventListQuery>(),
                It.IsAny<CancellationToken>()),
            Times.Never);
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task GetEvents_EmptyHistory_ReturnsEmptyPage()
    {
        const int unitId = 10;

        var query = new LogisticUnitEventListQuery
        {
            Page = 1,
            PageSize = 20
        };

        var unit = new LogisticUnit
        {
            Id = unitId,
            Code = "LE-010"
        };

        _repository
            .Setup(x => x.GetByIdAsync(
                unitId,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(unit);

        _repository
            .Setup(x => x.GetEventsPageAsync(
                unitId,
                query,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((
                (IReadOnlyList<LogisticUnitEventDto>)
                    Array.Empty<LogisticUnitEventDto>(),
                0));

        var result = await _service.GetEventsPageAsync(
            unitId,
            query,
            CancellationToken.None);

        Assert.NotNull(result);
        Assert.Empty(result!.Items);
        Assert.Equal(0, result.TotalCount);
        Assert.Equal(1, result.Page);
        Assert.Equal(20, result.PageSize);
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task GetEvents_ExistingHistory_ReturnsPage()
    {
        const int unitId = 10;

        var query = new LogisticUnitEventListQuery
        {
            Page = 2,
            PageSize = 10,
            EventType = LogisticUnitEventType.Stored
        };

        var unit = new LogisticUnit
        {
            Id = unitId,
            Code = "LE-010"
        };

        var events = new List<LogisticUnitEventDto>
        {
            new(
                Id: 1,
                LogisticUnitId: unitId,
                LogisticUnitCode: "LE-010",
                EventType: "Stored",
                OccurredAtUtc: DateTime.UtcNow,
                PerformedByUserId: "worker-001",
                PerformedByUserName: "worker@test.local",
                PerformedByFullName: "Test Worker",
                FromStorageLocationId: null,
                FromLocationCode: null,
                ToStorageLocationId: 20,
                ToLocationCode: "A-01",
                GoodsReceiptId: null,
                GoodsReceiptNumber: null,
                Note: null)
        };

        _repository
            .Setup(x => x.GetByIdAsync(
                unitId,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(unit);

        _repository
            .Setup(x => x.GetEventsPageAsync(
                unitId,
                query,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((
                (IReadOnlyList<LogisticUnitEventDto>)events,
                11));

        var result = await _service.GetEventsPageAsync(
            unitId,
            query,
            CancellationToken.None);

        Assert.NotNull(result);
        Assert.Single(result!.Items);

        Assert.Equal(11, result.TotalCount);
        Assert.Equal(2, result.Page);
        Assert.Equal(10, result.PageSize);

        var audit = result.Items[0];

        Assert.Equal("Stored", audit.EventType);
        Assert.Equal("LE-010", audit.LogisticUnitCode);
        Assert.Equal("worker-001", audit.PerformedByUserId);
        Assert.Equal("Test Worker", audit.PerformedByFullName);
        Assert.Equal("A-01", audit.ToLocationCode);
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task GetEventReport_Empty_ReturnsEmptyPage()
    {
        var query = new LogisticUnitEventReportQuery
        {
            Page = 1,
            PageSize = 20
        };

        _repository
            .Setup(x => x.GetEventReportPageAsync(
                query,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((
                (IReadOnlyList<LogisticUnitEventDto>)
                    Array.Empty<LogisticUnitEventDto>(),
                0));

        var result = await _service
            .GetEventReportPageAsync(
                query,
                CancellationToken.None);

        Assert.NotNull(result);
        Assert.Empty(result.Items);
        Assert.Equal(0, result.TotalCount);
        Assert.Equal(1, result.Page);
        Assert.Equal(20, result.PageSize);

        VerifyNoSave();
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task GetEventReport_ExistingEvents_ReturnsPage()
    {
        var query = new LogisticUnitEventReportQuery
        {
            Page = 1,
            PageSize = 10
        };

        var events = new List<LogisticUnitEventDto>
        {
            new(
                Id: 1,
                LogisticUnitId: 10,
                LogisticUnitCode: "LE-010",
                EventType: "Picked",
                OccurredAtUtc: DateTime.UtcNow,
                PerformedByUserId: "worker-001",
                PerformedByUserName: "worker@test.local",
                PerformedByFullName: "Test Worker",
                FromStorageLocationId: 20,
                FromLocationCode: "A-01",
                ToStorageLocationId: null,
                ToLocationCode: null,
                GoodsReceiptId: null,
                GoodsReceiptNumber: null,
                Note: "Picking test"),

            new(
                Id: 2,
                LogisticUnitId: 11,
                LogisticUnitCode: "LE-011",
                EventType: "Stored",
                OccurredAtUtc: DateTime.UtcNow,
                PerformedByUserId: "worker-002",
                PerformedByUserName: "worker2@test.local",
                PerformedByFullName: "Second Worker",
                FromStorageLocationId: null,
                FromLocationCode: null,
                ToStorageLocationId: 30,
                ToLocationCode: "B-01",
                GoodsReceiptId: null,
                GoodsReceiptNumber: null,
                Note: null)
        };

        _repository
            .Setup(x => x.GetEventReportPageAsync(
                query,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((
                (IReadOnlyList<LogisticUnitEventDto>)events,
                2));

        var result = await _service
            .GetEventReportPageAsync(
                query,
                CancellationToken.None);

        Assert.Equal(2, result.TotalCount);
        Assert.Equal(2, result.Items.Count);

        Assert.Equal(
            "LE-010",
            result.Items[0].LogisticUnitCode);

        Assert.Equal(
            "Picked",
            result.Items[0].EventType);

        Assert.Equal(
            "Test Worker",
            result.Items[0].PerformedByFullName);

        Assert.Equal(
            "LE-011",
            result.Items[1].LogisticUnitCode);

        VerifyNoSave();
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    [Fact]
    public async Task GetEventReport_WithFilters_PassesQueryToRepository()
    {
        var query = new LogisticUnitEventReportQuery
        {
            Page = 2,
            PageSize = 10,
            LogisticUnitId = 10,
            Search = "LE-010",
            EventType = LogisticUnitEventType.Picked,
            UserId = "worker-001",

            FromUtc = new DateTimeOffset(
                2026, 12, 1, 0, 0, 0,
                TimeSpan.Zero),

            ToUtc = new DateTimeOffset(
                2026, 12, 8, 0, 0, 0,
                TimeSpan.Zero)
        };

        _repository
            .Setup(x => x.GetEventReportPageAsync(
                query,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((
                (IReadOnlyList<LogisticUnitEventDto>)
                    Array.Empty<LogisticUnitEventDto>(),
                10));

        var result = await _service
            .GetEventReportPageAsync(
                query,
                CancellationToken.None);

        Assert.Equal(2, result.Page);
        Assert.Equal(10, result.PageSize);
        Assert.Equal(10, result.TotalCount);

        _repository.Verify(
            x => x.GetEventReportPageAsync(
                It.Is<LogisticUnitEventReportQuery>(q =>
                    q.LogisticUnitId == 10 &&
                    q.Search == "LE-010" &&
                    q.EventType == LogisticUnitEventType.Picked &&
                    q.UserId == "worker-001" &&
                    q.FromUtc == query.FromUtc &&
                    q.ToUtc == query.ToUtc &&
                    q.Page == 2 &&
                    q.PageSize == 10),
                It.IsAny<CancellationToken>()),
            Times.Once);

        VerifyNoSave();
    }

    // ---------- Test helpers ----------

    private static LogisticUnit TestUnit(
        LogisticUnitStatus status = LogisticUnitStatus.Created,
        int? locationId = null)
    {
        return new LogisticUnit
        {
            Id = UnitId,
            Code = "LE-010",
            Status = status,
            StorageLocationId = locationId,
            StorageLocation = locationId.HasValue
                ? TestLocation(locationId.Value,
                    locationId.Value == FromLocationId ? "A-01" : "B-01")
                : null,
            CreatedAtUtc = new DateTime(2026, 1, 1, 8, 0, 0, DateTimeKind.Utc)
        };
    }

    private static StorageLocation TestLocation(int id, string code)
    {
        return new StorageLocation { Id = id, Code = code, IsActive = true };
    }

    private static StoreLogisticUnitRequest StoreRequest()
    {
        return new StoreLogisticUnitRequest { StorageLocationId = ToLocationId };
    }

    private static MoveLogisticUnitRequest MoveRequest(string? note = "check label")
    {
        return new MoveLogisticUnitRequest
        {
            ToStorageLocationId = ToLocationId,
            Note = note
        };
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    private static LogisticUnitMovement TestMovement()
    {
        return new LogisticUnitMovement
        {
            Id = MovementId,
            LogisticUnitId = UnitId,
            LogisticUnit = TestUnit(LogisticUnitStatus.Stored, ToLocationId),
            FromStorageLocationId = FromLocationId,
            FromLocationCode = "A-01",
            ToStorageLocationId = ToLocationId,
            ToLocationCode = "B-01",
            Note = "check label",
            MovedAtUtc = new DateTime(2026, 2, 1, 9, 0, 0, DateTimeKind.Utc)
        };
    }

    private void SetupTrackedUnit(LogisticUnit unit)
    {
        _repository.Setup(x => x.GetTrackedByIdAsync(
                UnitId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(unit);
    }

    private void SetupAllowedStore(LogisticUnit unit)
    {
        SetupTrackedUnit(unit);
        _repository.Setup(x => x.HasItemsAsync(
                UnitId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        _repository.Setup(x => x.GetAllowedStoreLocationAsync(
                UnitId, ToLocationId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(TestLocation(ToLocationId, "B-01"));
    }

    private void SetupAllowedMove(LogisticUnit unit)
    {
        SetupTrackedUnit(unit);
        _repository.Setup(x => x.GetValidMoveDestinationAsync(
                FromLocationId, ToLocationId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(TestLocation(ToLocationId, "B-01"));
    }

    // Sprawdzam zachowanie systemu w tym przypadku.
    private void SetupCreatedMovement(
        LogisticUnit unit,
        Action<LogisticUnitMovement>? onCreate = null)
    {
        LogisticUnitMovement? created = null;
        _repository.Setup(x => x.AddMovementAsync(
                It.IsAny<LogisticUnitMovement>(), It.IsAny<CancellationToken>()))
            .Callback<LogisticUnitMovement, CancellationToken>((movement, _) =>
            {
                movement.Id = MovementId;
                movement.LogisticUnit = unit;
                created = movement;
                onCreate?.Invoke(movement);
            })
            .Returns(Task.CompletedTask);

        _repository.Setup(x => x.GetMovementByIdAsync(
                UnitId, MovementId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(() => created);
    }

    private void VerifyNoSave()
    {
        _repository.Verify(x => x.SaveChangesAsync(
            It.IsAny<CancellationToken>()), Times.Never);
    }

    private void VerifySavedOnce()
    {
        _repository.Verify(x => x.SaveChangesAsync(
            It.IsAny<CancellationToken>()), Times.Once);
    }

    private void VerifyMovementAddedOnce()
    {
        _repository.Verify(x => x.AddMovementAsync(
            It.IsAny<LogisticUnitMovement>(), It.IsAny<CancellationToken>()),
            Times.Once);
    }
}
