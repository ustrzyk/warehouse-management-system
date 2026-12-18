
using Moq;
using Xunit;
using Warehouse.Application.DTOs.Shipments;
using Warehouse.Application.Exceptions;
using Warehouse.Application.Interfaces.Repositories;
using Warehouse.Application.Services;
using Warehouse.Domain.Entities;
using Warehouse.Domain.Enums;

namespace Warehouse.Tests.Services;

// Testy odczytu, tworzenia i wysyłki przesyłek dla zamówień.
public class ShipmentServiceTests
{
    private const int OrderId = 5;
    private const int ShipmentId = 20;
    private const string TestUserId = "test-manager-001";

    private readonly Mock<IShipmentRepository> _repository = new();
    private readonly ShipmentService _service;

    public ShipmentServiceTests()
    {
        _service = new ShipmentService(_repository.Object);
    }

    // ---------- Reading shipments ----------

    // Sprawdzam, że dla nieistniejącej przesyłki dostaję null.
    [Fact]
    public async Task GetById_MissingShipment_ReturnsNull()
    {
        _repository
            .Setup(x => x.GetByIdAsync(
                ShipmentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((Shipment?)null);

        var result = await _service.GetByIdAsync(
            ShipmentId, CancellationToken.None);

        Assert.Null(result);
        VerifyNoSave();
    }

    // Weryfikuję mapowanie przesyłki na DTO razem z numerem zamówienia i statusem.
    [Fact]
    public async Task GetById_ExistingShipment_ReturnsDto()
    {
        var shipment = TestShipment();

        _repository
            .Setup(x => x.GetByIdAsync(
                ShipmentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(shipment);

        var result = await _service.GetByIdAsync(
            ShipmentId, CancellationToken.None);

        Assert.NotNull(result);
        Assert.Equal(ShipmentId, result!.Id);
        Assert.Equal("SHP-00000005", result.Number);
        Assert.Equal("ORD-005", result.WarehouseOrderNumber);
        Assert.Equal("Prepared", result.Status);

        VerifyNoSave();
    }

    // Upewniam się, że zamówienie bez przesyłki zwraca null.
    [Fact]
    public async Task GetByOrderId_MissingShipment_ReturnsNull()
    {
        _repository
            .Setup(x => x.GetByOrderIdAsync(
                OrderId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((Shipment?)null);

        var result = await _service.GetByOrderIdAsync(
            OrderId, CancellationToken.None);

        Assert.Null(result);
        VerifyNoSave();
    }

    // Sprawdzam, że po Id zamówienia znajduję jego przesyłkę z przewoźnikiem.
    [Fact]
    public async Task GetByOrderId_ExistingShipment_ReturnsDto()
    {
        var shipment = TestShipment();

        _repository
            .Setup(x => x.GetByOrderIdAsync(
                OrderId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(shipment);

        var result = await _service.GetByOrderIdAsync(
            OrderId, CancellationToken.None);

        Assert.NotNull(result);
        Assert.Equal(ShipmentId, result!.Id);
        Assert.Equal(OrderId, result.WarehouseOrderId);
        Assert.Equal("DHL", result.CarrierName);

        VerifyNoSave();
    }

    // Weryfikuję stronicowanie listy przesyłek i przepisanie liczby wszystkich wyników.
    [Fact]
    public async Task GetPage_ExistingShipments_ReturnsPagedResult()
    {
        var query = new ShipmentListQuery
        {
            Page = 2,
            PageSize = 10
        };

        var shipments = new List<Shipment>
        {
            TestShipment()
        };

        _repository
            .Setup(x => x.GetPageAsync(
                query,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((
                (IReadOnlyList<Shipment>)shipments,
                11));

        var result = await _service.GetPageAsync(
            query,
            CancellationToken.None);

        Assert.Equal(11, result.TotalCount);
        Assert.Equal(2, result.Page);
        Assert.Equal(10, result.PageSize);
        Assert.Single(result.Items);
        Assert.Equal("SHP-00000005", result.Items[0].Number);

        VerifyNoSave();
    }

    // ---------- Creating shipments ----------

    // Sprawdzam, że pusty przewoźnik odpada, zanim w ogóle sięgnę po zamówienie.
    [Fact]
    public async Task Create_EmptyCarrier_ThrowsException()
    {
        var request = ValidRequest();
        request.CarrierName = "   ";

        await Assert.ThrowsAsync<InvalidShipmentException>(
            () => _service.CreateAsync(
                request,
                TestUserId,
                CancellationToken.None));

        _repository.Verify(
            x => x.GetOrderByIdAsync(
                It.IsAny<int>(),
                It.IsAny<CancellationToken>()),
            Times.Never);

        VerifyNoSave();
    }

    // Upewniam się, że nie utworzę przesyłki dla nieistniejącego zamówienia.
    [Fact]
    public async Task Create_MissingOrder_ThrowsException()
    {
        _repository
            .Setup(x => x.GetOrderByIdAsync(
                OrderId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((WarehouseOrder?)null);

        await Assert.ThrowsAsync<InvalidShipmentException>(
            () => _service.CreateAsync(
                ValidRequest(),
                TestUserId,
                CancellationToken.None));

        VerifyNoSave();
    }

    // Sprawdzam, że przesyłkę mogę utworzyć tylko dla zamówienia w statusie Completed.
    [Theory]
    [InlineData(WarehouseOrderStatus.Draft)]
    [InlineData(WarehouseOrderStatus.Released)]
    [InlineData(WarehouseOrderStatus.Shipped)]
    public async Task Create_OrderNotCompleted_ThrowsException(
        WarehouseOrderStatus status)
    {
        var order = TestOrder(status);

        _repository
            .Setup(x => x.GetOrderByIdAsync(
                OrderId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(order);

        await Assert.ThrowsAsync<InvalidShipmentException>(
            () => _service.CreateAsync(
                ValidRequest(),
                TestUserId,
                CancellationToken.None));

        _repository.Verify(
            x => x.ExistsForOrderAsync(
                It.IsAny<int>(),
                It.IsAny<CancellationToken>()),
            Times.Never);

        VerifyNoSave();
    }

    // Weryfikuję, że jedno zamówienie może mieć tylko jedną przesyłkę.
    [Fact]
    public async Task Create_ExistingShipment_ThrowsConflict()
    {
        var order = TestOrder();

        _repository
            .Setup(x => x.GetOrderByIdAsync(
                OrderId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(order);

        _repository
            .Setup(x => x.ExistsForOrderAsync(
                OrderId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        await Assert.ThrowsAsync<ShipmentConflictException>(
            () => _service.CreateAsync(
                ValidRequest(),
                TestUserId,
                CancellationToken.None));

        _repository.Verify(
            x => x.AddAsync(
                It.IsAny<Shipment>(),
                It.IsAny<CancellationToken>()),
            Times.Never);

        VerifyNoSave();
    }

    // Sprawdzam, że nowa przesyłka ma przycięte pola, status Prepared i autora.
    [Fact]
    public async Task Create_Valid_NormalizesFieldsAndSaves()
    {
        ConfigureValidCreation();

        var request = new CreateShipmentRequest
        {
            WarehouseOrderId = OrderId,
            CarrierName = "  DHL  ",
            TrackingNumber = "  TRACK-123  "
        };

        var result = await _service.CreateAsync(
            request,
            TestUserId,
            CancellationToken.None);

        Assert.Equal(ShipmentId, result.Id);
        Assert.Equal("SHP-00000005", result.Number);
        Assert.Equal(OrderId, result.WarehouseOrderId);
        Assert.Equal("ORD-005", result.WarehouseOrderNumber);
        Assert.Equal("DHL", result.CarrierName);
        Assert.Equal("TRACK-123", result.TrackingNumber);
        Assert.Equal("Prepared", result.Status);
        Assert.Equal(0, result.Revision);
        Assert.Null(result.ShippedAtUtc);
        Assert.Equal(TestUserId, result.CreatedByUserId);
        Assert.Null(result.ShippedByUserId);

        _repository.Verify(
            x => x.AddAsync(
                It.Is<Shipment>(s =>
                    s.Number == "SHP-00000005" &&
                    s.WarehouseOrderId == OrderId &&
                    s.CarrierName == "DHL" &&
                    s.TrackingNumber == "TRACK-123" &&
                    s.Status == ShipmentStatus.Prepared),
                It.IsAny<CancellationToken>()),
            Times.Once);

        VerifySavedOnce();
    }

    // Upewniam się, że numer śledzenia z samych spacji zapisuję jako null.
    [Fact]
    public async Task Create_EmptyTrackingNumber_BecomesNull()
    {
        ConfigureValidCreation();

        var request = ValidRequest();
        request.TrackingNumber = "   ";

        var result = await _service.CreateAsync(
            request,
            TestUserId,
            CancellationToken.None);

        Assert.Null(result.TrackingNumber);
        Assert.Equal("Prepared", result.Status);

        VerifySavedOnce();
    }

    // ---------- Dispatching shipments ----------

    // Sprawdzam, że wysyłka nieistniejącej przesyłki zwraca null bez zapisu.
    [Fact]
    public async Task Dispatch_MissingShipment_ReturnsNull()
    {
        _repository
            .Setup(x => x.GetTrackedByIdAsync(
                ShipmentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((Shipment?)null);

        var result = await _service.DispatchAsync(
            ShipmentId,
            TestUserId,
            CancellationToken.None);

        Assert.Null(result);
        VerifyNoSave();
    }

    // Weryfikuję, że nie da się wysłać tej samej przesyłki drugi raz.
    [Fact]
    public async Task Dispatch_AlreadyShipped_ThrowsConflict()
    {
        var shipment = TestShipment(
            shipmentStatus: ShipmentStatus.Shipped);

        _repository
            .Setup(x => x.GetTrackedByIdAsync(
                ShipmentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(shipment);

        await Assert.ThrowsAsync<ShipmentConflictException>(
            () => _service.DispatchAsync(
                ShipmentId,
                TestUserId,
                CancellationToken.None));

        Assert.Equal(2, shipment.Revision);
        VerifyNoSave();
    }

    // Sprawdzam, że nie wyślę przesyłki, jeśli zamówienie nie jest skompletowane.
    [Fact]
    public async Task Dispatch_OrderNotCompleted_ThrowsConflict()
    {
        var shipment = TestShipment(
            orderStatus: WarehouseOrderStatus.Released);

        _repository
            .Setup(x => x.GetTrackedByIdAsync(
                ShipmentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(shipment);

        await Assert.ThrowsAsync<ShipmentConflictException>(
            () => _service.DispatchAsync(
                ShipmentId,
                TestUserId,
                CancellationToken.None));

        Assert.Equal(ShipmentStatus.Prepared, shipment.Status);
        Assert.Null(shipment.ShippedAtUtc);
        Assert.Equal(2, shipment.Revision);

        VerifyNoSave();
    }

    // Sprawdzam, że wysyłka zmienia status przesyłki i zamówienia na Shipped z tą samą datą.
    [Fact]
    public async Task Dispatch_Valid_UpdatesShipmentAndOrder()
    {
        var shipment = TestShipment();
        var order = shipment.WarehouseOrder;

        _repository
            .Setup(x => x.GetTrackedByIdAsync(
                ShipmentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(shipment);

        _repository
            .Setup(x => x.SaveChangesAsync(
                It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        // Zapamiętuję przedział czasu, w którym musi się zmieścić data wysyłki.
        var before = DateTime.UtcNow;

        var result = await _service.DispatchAsync(
            ShipmentId,
            TestUserId,
            CancellationToken.None);

        var after = DateTime.UtcNow;

        Assert.NotNull(result);
        Assert.Equal("Shipped", result!.Status);
        Assert.Equal(ShipmentStatus.Shipped, shipment.Status);
        Assert.Equal(WarehouseOrderStatus.Shipped, order.Status);

        Assert.NotNull(shipment.ShippedAtUtc);
        Assert.NotNull(order.ShippedAtUtc);

        Assert.Equal(
            shipment.ShippedAtUtc,
            order.ShippedAtUtc);

        Assert.Equal(
            shipment.ShippedAtUtc,
            result.ShippedAtUtc);

        Assert.InRange(
            shipment.ShippedAtUtc!.Value,
            before,
            after);

        // Rewizja przesyłki i zamówienia rośnie o jeden.
        Assert.Equal(3, shipment.Revision);
        Assert.Equal(4, order.Revision);
        Assert.Equal(3, result.Revision);
        Assert.Equal(TestUserId, shipment.ShippedByUserId);
        Assert.Equal(TestUserId, result.ShippedByUserId);

        VerifySavedOnce();
    }

    // Upewniam się, że przesyłki nie utworzy nikt bez identyfikatora użytkownika.
    [Theory]
    [InlineData("")]
    [InlineData(" ")]
    public async Task Create_MissingActor_ThrowsException(
        string userId)
    {
        await Assert.ThrowsAsync<InvalidShipmentException>(
            () => _service.CreateAsync(
                ValidRequest(),
                userId,
                CancellationToken.None));

        VerifyNoSave();
    }

    // Sprawdzam, że wysyłka bez identyfikatora użytkownika jest odrzucana.
    [Theory]
    [InlineData("")]
    [InlineData(" ")]
    public async Task Dispatch_MissingActor_ThrowsException(
        string userId)
    {
        await Assert.ThrowsAsync<InvalidShipmentException>(
            () => _service.DispatchAsync(
                ShipmentId,
                userId,
                CancellationToken.None));

        VerifyNoSave();
    }

    // Weryfikuję, że wysyłka przez innego użytkownika nie nadpisuje autora przesyłki.
    [Fact]
    public async Task Dispatch_DifferentUser_PreservesCreator()
    {
        var shipment = TestShipment();

        shipment.CreatedByUserId = "creator-001";

        _repository
            .Setup(x => x.GetTrackedByIdAsync(
                ShipmentId,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(shipment);

        _repository
            .Setup(x => x.SaveChangesAsync(
                It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        var result = await _service.DispatchAsync(
            ShipmentId,
            TestUserId,
            CancellationToken.None);

        Assert.NotNull(result);

        Assert.Equal(
            "creator-001",
            result!.CreatedByUserId);

        Assert.Equal(
            TestUserId,
            result.ShippedByUserId);

        VerifySavedOnce();
    }

    // ---------- Test helpers ----------

    // Przygotowuję ukończone zamówienie bez przesyłki i symuluję zapis nowej przesyłki.
    private void ConfigureValidCreation()
    {
        var order = TestOrder();
        Shipment? createdShipment = null;

        _repository
            .Setup(x => x.GetOrderByIdAsync(
                OrderId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(order);

        _repository
            .Setup(x => x.ExistsForOrderAsync(
                OrderId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        _repository
            .Setup(x => x.AddAsync(
                It.IsAny<Shipment>(),
                It.IsAny<CancellationToken>()))
            .Callback<Shipment, CancellationToken>((shipment, _) =>
            {
                shipment.Id = ShipmentId;
                shipment.WarehouseOrder = order;
                shipment.CreatedByUserId ??= TestUserId;
                createdShipment = shipment;
            })
            .Returns(Task.CompletedTask);

        _repository
            .Setup(x => x.SaveChangesAsync(
                It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        _repository
            .Setup(x => x.GetByIdAsync(
                ShipmentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(() => createdShipment);
    }

    // Upewniam się, że nie było żadnego zapisu do bazy.
    private void VerifyNoSave()
    {
        _repository.Verify(
            x => x.SaveChangesAsync(
                It.IsAny<CancellationToken>()),
            Times.Never);
    }

    // Sprawdzam, że zmiany zapisałem dokładnie raz.
    private void VerifySavedOnce()
    {
        _repository.Verify(
            x => x.SaveChangesAsync(
                It.IsAny<CancellationToken>()),
            Times.Once);
    }

    // Tworzę poprawne żądanie przesyłki z przewoźnikiem DHL.
    private static CreateShipmentRequest ValidRequest()
    {
        return new CreateShipmentRequest
        {
            WarehouseOrderId = OrderId,
            CarrierName = "DHL",
            TrackingNumber = "TRACK-001"
        };
    }

    // Tworzę zamówienie testowe, domyślnie już skompletowane.
    private static WarehouseOrder TestOrder(
        WarehouseOrderStatus status = WarehouseOrderStatus.Completed)
    {
        return new WarehouseOrder
        {
            Id = OrderId,
            Number = "ORD-005",
            Status = status,
            Revision = 3
        };
    }

    // Tworzę przesyłkę testową z podpiętym zamówieniem i wybranymi statusami.
    private static Shipment TestShipment(
        WarehouseOrderStatus orderStatus =
            WarehouseOrderStatus.Completed,
        ShipmentStatus shipmentStatus =
            ShipmentStatus.Prepared)
    {
        return new Shipment
        {
            Id = ShipmentId,
            Number = "SHP-00000005",
            WarehouseOrderId = OrderId,
            WarehouseOrder = TestOrder(orderStatus),
            CarrierName = "DHL",
            TrackingNumber = "TRACK-001",
            Status = shipmentStatus,
            Revision = 2
        };
    }
}
