
using System.Globalization;
using Moq;
using Xunit;
using Warehouse.Application.DTOs.GoodsReceipts;
using Warehouse.Application.Exceptions;
using Warehouse.Application.Interfaces.Repositories;
using Warehouse.Application.Services;
using Warehouse.Domain.Entities;
using Warehouse.Domain.Enums;

namespace Warehouse.Tests.Services;

// Testy przyjęć towaru: tworzenie dokumentu, dodawanie pozycji i zatwierdzanie.
public class GoodsReceiptServiceTests
{
    private const int ReceiptId = 5;
    private const int WarehouseId = 1;
    private const int ItemId = 11;
    private const int ProductId = 100;
    private const string TestUserId = "test-worker-001";

    private readonly Mock<IGoodsReceiptRepository> _repository = new();
    private readonly GoodsReceiptService _service;

    public GoodsReceiptServiceTests()
    {
        _service = new GoodsReceiptService(_repository.Object);
    }

    // ---------- Creating goods receipts ----------

    // Sprawdzam, że numer przyjęcia z samych spacji jest odrzucany.
    [Fact]
    public async Task Create_EmptyNumber_ThrowsException()
    {
        var request = ValidCreateRequest();
        request.Number = "   ";

        await Assert.ThrowsAsync<InvalidGoodsReceiptException>(
            () => _service.CreateAsync(
                request, CancellationToken.None));

        VerifyNoSave();
    }

    // Upewniam się, że nie założę przyjęcia w nieaktywnym magazynie.
    [Fact]
    public async Task Create_InactiveWarehouse_ThrowsException()
    {
        _repository
            .Setup(x => x.WarehouseIsActiveAsync(
                WarehouseId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        await Assert.ThrowsAsync<InvalidGoodsReceiptException>(
            () => _service.CreateAsync(
                ValidCreateRequest(),
                CancellationToken.None));

        VerifyNoSave();
    }

    // Sprawdzam wykrycie duplikatu numeru także po przycięciu i zmianie na wielkie litery.
    [Fact]
    public async Task Create_DuplicateNumber_ThrowsException()
    {
        _repository
            .Setup(x => x.WarehouseIsActiveAsync(
                WarehouseId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        _repository
            .Setup(x => x.NumberExistsAsync(
                "GR-001", It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        var request = ValidCreateRequest();
        request.Number = "  gr-001  ";

        await Assert.ThrowsAsync<DuplicateGoodsReceiptException>(
            () => _service.CreateAsync(
                request, CancellationToken.None));

        _repository.Verify(
            x => x.AddAsync(
                It.IsAny<GoodsReceipt>(),
                It.IsAny<CancellationToken>()),
            Times.Never);

        VerifyNoSave();
    }

    // Weryfikuję, że nowe przyjęcie ma znormalizowane pola i startuje jako Draft.
    [Fact]
    public async Task Create_ValidReceipt_NormalizesAndSaves()
    {
        GoodsReceipt? addedReceipt = null;

        _repository
            .Setup(x => x.WarehouseIsActiveAsync(
                WarehouseId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        _repository
            .Setup(x => x.NumberExistsAsync(
                "GR-001", It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        // Symuluję zapis: nadaję Id i podpinam magazyn, żeby DTO miało jego kod.
        _repository
            .Setup(x => x.AddAsync(
                It.IsAny<GoodsReceipt>(),
                It.IsAny<CancellationToken>()))
            .Callback<GoodsReceipt, CancellationToken>((receipt, _) =>
            {
                receipt.Id = ReceiptId;
                receipt.Warehouse = TestWarehouse();
                addedReceipt = receipt;
            })
            .Returns(Task.CompletedTask);

        _repository
            .Setup(x => x.GetByIdAsync(
                ReceiptId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(() => addedReceipt);

        var request = new CreateGoodsReceiptRequest
        {
            Number = "  gr-001  ",
            WarehouseId = WarehouseId,
            SupplierName = "  Test Supplier  "
        };

        var result = await _service.CreateAsync(
            request, CancellationToken.None);

        Assert.Equal(ReceiptId, result.Id);
        Assert.Equal("GR-001", result.Number);
        Assert.Equal("Test Supplier", result.SupplierName);
        Assert.Equal("WH-01", result.WarehouseCode);
        Assert.Equal("Draft", result.Status);
        Assert.Null(result.ReceivedAtUtc);
        Assert.Null(result.LogisticUnitId);

        _repository.Verify(
            x => x.AddAsync(
                It.IsAny<GoodsReceipt>(),
                It.IsAny<CancellationToken>()),
            Times.Once);

        VerifySavedOnce();
    }

    // ---------- Adding receipt items ----------

    // Sprawdzam, że dodanie pozycji do nieistniejącego przyjęcia zwraca null.
    [Fact]
    public async Task AddItem_MissingReceipt_ReturnsNull()
    {
        _repository
            .Setup(x => x.GetTrackedByIdAsync(
                ReceiptId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((GoodsReceipt?)null);

        var result = await _service.AddItemAsync(
            ReceiptId,
            ValidItemRequest(),
            CancellationToken.None);

        Assert.Null(result);
        VerifyNoSave();
    }

    // Upewniam się, że pozycje mogę dodawać tylko do przyjęcia w wersji roboczej.
    [Fact]
    public async Task AddItem_ReceiptNotDraft_ThrowsException()
    {
        var receipt = TestReceipt(GoodsReceiptStatus.Received);

        ConfigureTrackedReceipt(receipt);

        await Assert.ThrowsAsync<InvalidGoodsReceiptException>(
            () => _service.AddItemAsync(
                ReceiptId,
                ValidItemRequest(),
                CancellationToken.None));

        VerifyNoSave();
    }

    // Sprawdzam odrzucenie ilości zerowej, ujemnej i z za dużą liczbą miejsc po przecinku.
    [Theory]
    [InlineData("0")]
    [InlineData("-1")]
    [InlineData("1.2345")]
    public async Task AddItem_InvalidQuantity_ThrowsException(
        string quantityText)
    {
        var receipt = TestReceipt();

        ConfigureTrackedReceipt(receipt);

        // Ilość przekazuję jako tekst, bo atrybut nie przyjmie wartości decimal.
        var request = ValidItemRequest();
        request.Quantity = decimal.Parse(
            quantityText, CultureInfo.InvariantCulture);

        await Assert.ThrowsAsync<InvalidGoodsReceiptException>(
            () => _service.AddItemAsync(
                ReceiptId,
                request,
                CancellationToken.None));

        VerifyNoSave();
    }

    // Weryfikuję, że nie przyjmę na dokument nieaktywnego produktu.
    [Fact]
    public async Task AddItem_InactiveProduct_ThrowsException()
    {
        var receipt = TestReceipt();

        ConfigureTrackedReceipt(receipt);

        _repository
            .Setup(x => x.ProductIsActiveAsync(
                ProductId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        await Assert.ThrowsAsync<InvalidGoodsReceiptException>(
            () => _service.AddItemAsync(
                ReceiptId,
                ValidItemRequest(),
                CancellationToken.None));

        VerifyNoSave();
    }

    // Sprawdzam, że partia musi być aktywna i należeć do wybranego produktu.
    [Fact]
    public async Task AddItem_InvalidBatch_ThrowsException()
    {
        var receipt = TestReceipt();

        ConfigureTrackedReceipt(receipt);

        _repository
            .Setup(x => x.ProductIsActiveAsync(
                ProductId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        _repository
            .Setup(x => x.BatchIsActiveForProductAsync(
                7,
                ProductId,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        var request = ValidItemRequest();
        request.ProductBatchId = 7;

        await Assert.ThrowsAsync<InvalidGoodsReceiptException>(
            () => _service.AddItemAsync(
                ReceiptId,
                request,
                CancellationToken.None));

        VerifyNoSave();
    }

    // Upewniam się, że ten sam produkt bez partii nie trafi na przyjęcie dwa razy.
    [Fact]
    public async Task AddItem_DuplicateItem_ThrowsException()
    {
        var receipt = TestReceipt();

        ConfigureTrackedReceipt(receipt);

        _repository
            .Setup(x => x.ProductIsActiveAsync(
                ProductId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        _repository
            .Setup(x => x.ItemExistsAsync(
                ReceiptId,
                ProductId,
                null,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        await Assert.ThrowsAsync<DuplicateGoodsReceiptException>(
            () => _service.AddItemAsync(
                ReceiptId,
                ValidItemRequest(),
                CancellationToken.None));

        _repository.Verify(
            x => x.AddItemAsync(
                It.IsAny<GoodsReceiptItem>(),
                It.IsAny<CancellationToken>()),
            Times.Never);

        VerifyNoSave();
    }

    // Sprawdzam, że dodanie pozycji podbija rewizję przyjęcia i zapisuje zmiany.
    [Fact]
    public async Task AddItem_Valid_IncrementsRevisionAndSaves()
    {
        var receipt = TestReceipt(withItem: false);

        ConfigureTrackedReceipt(receipt);

        _repository
            .Setup(x => x.ProductIsActiveAsync(
                ProductId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        // Symuluję zapis pozycji z nadanym Id i podpiętym produktem.
        GoodsReceiptItem? addedItem = null;

        _repository
            .Setup(x => x.AddItemAsync(
                It.IsAny<GoodsReceiptItem>(),
                It.IsAny<CancellationToken>()))
            .Callback<GoodsReceiptItem, CancellationToken>((item, _) =>
            {
                item.Id = ItemId;
                item.Product = TestProduct();
                addedItem = item;
            })
            .Returns(Task.CompletedTask);

        _repository
            .Setup(x => x.GetItemByIdAsync(
                ReceiptId,
                ItemId,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(() => addedItem);

        var result = await _service.AddItemAsync(
            ReceiptId,
            ValidItemRequest(),
            CancellationToken.None);

        Assert.NotNull(result);
        Assert.Equal(ItemId, result!.Id);
        Assert.Equal(ReceiptId, result.GoodsReceiptId);
        Assert.Equal(ProductId, result.ProductId);
        Assert.Equal("SKU-001", result.ProductCode);
        Assert.Equal(10m, result.Quantity);
        Assert.Equal(3, receipt.Revision);

        _repository.Verify(
            x => x.AddItemAsync(
                It.IsAny<GoodsReceiptItem>(),
                It.IsAny<CancellationToken>()),
            Times.Once);

        VerifySavedOnce();
    }

    // ---------- Confirming goods receipts ----------

    // Sprawdzam, że zatwierdzenie nieistniejącego przyjęcia zwraca null i nie tworzy palety.
    [Fact]
    public async Task Confirm_MissingReceipt_ReturnsNull()
    {
        _repository
            .Setup(x => x.GetTrackedWithItemsAsync(
                ReceiptId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((GoodsReceipt?)null);

        var result = await _service.ConfirmAsync(
            ReceiptId, CancellationToken.None);

        Assert.Null(result);
        VerifyNoPalletCreated();
        VerifyNoSave();
    }

    // Upewniam się, że przyjęcia nie da się zatwierdzić drugi raz.
    [Fact]
    public async Task Confirm_AlreadyReceived_ThrowsException()
    {
        var receipt = TestReceipt(GoodsReceiptStatus.Received);

        ConfigureConfirmation(receipt);

        await Assert.ThrowsAsync<GoodsReceiptAlreadyConfirmedException>(
            () => _service.ConfirmAsync(
                ReceiptId, CancellationToken.None));

        VerifyNoPalletCreated();
        VerifyNoSave();
    }

    // Sprawdzam, że przyjęcie z już przypisaną paletą traktuję jako zatwierdzone.
    [Fact]
    public async Task Confirm_ExistingPallet_ThrowsException()
    {
        var receipt = TestReceipt();
        receipt.LogisticUnitId = 99;

        ConfigureConfirmation(receipt);

        await Assert.ThrowsAsync<GoodsReceiptAlreadyConfirmedException>(
            () => _service.ConfirmAsync(
                ReceiptId, CancellationToken.None));

        VerifyNoPalletCreated();
        VerifyNoSave();
    }

    // Weryfikuję, że nie zatwierdzę przyjęcia w magazynie, który został wyłączony.
    [Fact]
    public async Task Confirm_InactiveWarehouse_ThrowsException()
    {
        var receipt = TestReceipt();
        receipt.Warehouse.IsActive = false;

        ConfigureConfirmation(receipt);

        await Assert.ThrowsAsync<InvalidGoodsReceiptException>(
            () => _service.ConfirmAsync(
                ReceiptId, CancellationToken.None));

        Assert.Equal(GoodsReceiptStatus.Draft, receipt.Status);

        VerifyNoPalletCreated();
        VerifyNoSave();
    }

    // Sprawdzam, że przyjęcia bez żadnej pozycji nie da się zatwierdzić.
    [Fact]
    public async Task Confirm_EmptyReceipt_ThrowsException()
    {
        var receipt = TestReceipt(withItem: false);

        ConfigureConfirmation(receipt);

        await Assert.ThrowsAsync<InvalidGoodsReceiptException>(
            () => _service.ConfirmAsync(
                ReceiptId, CancellationToken.None));

        Assert.Equal(GoodsReceiptStatus.Draft, receipt.Status);

        VerifyNoPalletCreated();
        VerifyNoSave();
    }

    // Upewniam się, że błędna ilość na pozycji blokuje zatwierdzenie i status zostaje Draft.
    [Fact]
    public async Task Confirm_InvalidQuantity_ThrowsException()
    {
        var receipt = TestReceipt();
        receipt.Items.Single().Quantity = -2m;

        ConfigureConfirmation(receipt);

        await Assert.ThrowsAsync<InvalidGoodsReceiptException>(
            () => _service.ConfirmAsync(
                ReceiptId, CancellationToken.None));

        Assert.Equal(GoodsReceiptStatus.Draft, receipt.Status);

        VerifyNoPalletCreated();
        VerifyNoSave();
    }

    // Sprawdzam, że produkt wyłączony po dodaniu pozycji blokuje zatwierdzenie.
    [Fact]
    public async Task Confirm_InactiveProduct_ThrowsException()
    {
        var receipt = TestReceipt();

        ConfigureConfirmation(receipt, productActive: false);

        await Assert.ThrowsAsync<InvalidGoodsReceiptException>(
            () => _service.ConfirmAsync(
                ReceiptId, CancellationToken.None));

        VerifyNoPalletCreated();
        VerifyNoSave();
    }

    // Weryfikuję, że nieaktywna partia na pozycji uniemożliwia zatwierdzenie.
    [Fact]
    public async Task Confirm_InvalidBatch_ThrowsException()
    {
        var receipt = TestReceipt(batchId: 7);

        ConfigureConfirmation(receipt, batchActive: false);

        await Assert.ThrowsAsync<InvalidGoodsReceiptException>(
            () => _service.ConfirmAsync(
                ReceiptId, CancellationToken.None));

        VerifyNoPalletCreated();
        VerifyNoSave();
    }

    // Sprawdzam, że zatwierdzenie tworzy paletę z towarem i oznacza przyjęcie jako Received.
    [Fact]
    public async Task Confirm_Valid_CreatesPalletAndMarksReceived()
    {
        var receipt = TestReceipt();

        ConfigureConfirmation(receipt);

        // Przechwytuję nową paletę, żeby potem sprawdzić jej zawartość i historię.
        LogisticUnit? addedPallet = null;

        _repository
            .Setup(x => x.AddLogisticUnitAsync(
                It.IsAny<LogisticUnit>(),
                It.IsAny<CancellationToken>()))
            .Callback<LogisticUnit, CancellationToken>((pallet, _) =>
            {
                addedPallet = pallet;
                pallet.Id = 88;
            })
            .Returns(Task.CompletedTask);

        // Simulate EF Core assigning the foreign key
        // after saving the new pallet to the database.
        _repository
            .Setup(x => x.SaveChangesAsync(
                It.IsAny<CancellationToken>()))
            .Callback(() =>
            {
                receipt.LogisticUnitId = 88;
            })
            .Returns(Task.CompletedTask);

        var result = await _service.ConfirmAsync(
            ReceiptId,
            TestUserId,
            CancellationToken.None);

        Assert.NotNull(result);

        Assert.Equal("Received", result!.Status);
        Assert.Equal(88, result.LogisticUnitId);
        Assert.NotNull(result.ReceivedAtUtc);

        // Paleta powinna mieć w historii dwa zdarzenia: Created i Received.
        Assert.Equal(2, addedPallet!.Events.Count);

        Assert.Contains(
            addedPallet.Events,
            x => x.EventType ==
                LogisticUnitEventType.Created);

        Assert.Contains(
            addedPallet.Events,
            x => x.EventType ==
                LogisticUnitEventType.Received);

        Assert.All(addedPallet.Events, x =>
        {
            Assert.Equal(TestUserId, x.PerformedByUserId);
            Assert.Equal(ReceiptId, x.GoodsReceiptId);
        });

        Assert.Equal(
            GoodsReceiptStatus.Received,
            receipt.Status);

        Assert.Equal(3, receipt.Revision);

        Assert.NotNull(addedPallet);
        Assert.Same(addedPallet, receipt.LogisticUnit);

        // Kod palety buduję z numeru przyjęcia, a sama paleta nie ma jeszcze lokalizacji.
        Assert.Equal("LE-GR-00000005-AUTO", addedPallet!.Code);
        Assert.Equal(LogisticUnitStatus.Created, addedPallet.Status);
        Assert.Null(addedPallet.StorageLocationId);

        var palletItem = Assert.Single(addedPallet.Items);

        Assert.Equal(ProductId, palletItem.ProductId);
        Assert.Equal(10m, palletItem.Quantity);
        Assert.Null(palletItem.ProductBatchId);

        _repository.Verify(
            x => x.AddLogisticUnitAsync(
                It.IsAny<LogisticUnit>(),
                It.IsAny<CancellationToken>()),
            Times.Once);

        VerifySavedOnce();
    }

    // ---------- Test helpers ----------

    // Podpinam przyjęcie zwracane przy odczycie do edycji pozycji.
    private void ConfigureTrackedReceipt(GoodsReceipt receipt)
    {
        _repository
            .Setup(x => x.GetTrackedByIdAsync(
                ReceiptId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(receipt);
    }

    // Przygotowuję zatwierdzanie: przyjęcie z pozycjami oraz aktywność produktu i partii.
    private void ConfigureConfirmation(
        GoodsReceipt receipt,
        bool productActive = true,
        bool batchActive = true)
    {
        _repository
            .Setup(x => x.GetTrackedWithItemsAsync(
                ReceiptId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(receipt);

        _repository
            .Setup(x => x.ProductIsActiveAsync(
                ProductId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(productActive);

        _repository
            .Setup(x => x.BatchIsActiveForProductAsync(
                It.IsAny<int>(),
                ProductId,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(batchActive);
    }

    // Upewniam się, że żadna paleta nie została utworzona.
    private void VerifyNoPalletCreated()
    {
        _repository.Verify(
            x => x.AddLogisticUnitAsync(
                It.IsAny<LogisticUnit>(),
                It.IsAny<CancellationToken>()),
            Times.Never);
    }

    // Sprawdzam, że nic nie zostało zapisane w bazie.
    private void VerifyNoSave()
    {
        _repository.Verify(
            x => x.SaveChangesAsync(
                It.IsAny<CancellationToken>()),
            Times.Never);
    }

    // Weryfikuję pojedynczy zapis zmian.
    private void VerifySavedOnce()
    {
        _repository.Verify(
            x => x.SaveChangesAsync(
                It.IsAny<CancellationToken>()),
            Times.Once);
    }

    // Tworzę poprawne żądanie założenia przyjęcia.
    private static CreateGoodsReceiptRequest ValidCreateRequest()
    {
        return new CreateGoodsReceiptRequest
        {
            Number = "GR-001",
            WarehouseId = WarehouseId,
            SupplierName = "Test Supplier"
        };
    }

    // Tworzę poprawne żądanie pozycji: 10 sztuk produktu testowego bez partii.
    private static AddGoodsReceiptItemRequest ValidItemRequest()
    {
        return new AddGoodsReceiptItemRequest
        {
            ProductId = ProductId,
            Quantity = 10m
        };
    }

    // Tworzę aktywny magazyn testowy WH-01.
    private static global::Warehouse.Domain.Entities.Warehouse
        TestWarehouse()
    {
        return new global::Warehouse.Domain.Entities.Warehouse
        {
            Id = WarehouseId,
            Code = "WH-01",
            Name = "Test Warehouse",
            IsActive = true
        };
    }

    // Tworzę aktywny produkt testowy SKU-001.
    private static Product TestProduct()
    {
        return new Product
        {
            Id = ProductId,
            Code = "SKU-001",
            Name = "Test Product",
            IsActive = true
        };
    }

    // Tworzę przyjęcie testowe, opcjonalnie z jedną pozycją i wskazaną partią.
    private static GoodsReceipt TestReceipt(
        GoodsReceiptStatus status = GoodsReceiptStatus.Draft,
        bool withItem = true,
        int? batchId = null)
    {
        var receipt = new GoodsReceipt
        {
            Id = ReceiptId,
            Number = "GR-005",
            WarehouseId = WarehouseId,
            Warehouse = TestWarehouse(),
            Status = status,
            Revision = 2
        };

        if (withItem)
        {
            receipt.Items.Add(new GoodsReceiptItem
            {
                Id = ItemId,
                GoodsReceiptId = ReceiptId,
                GoodsReceipt = receipt,
                ProductId = ProductId,
                Product = TestProduct(),
                ProductBatchId = batchId,
                Quantity = 10m
            });
        }

        return receipt;
    }
}
