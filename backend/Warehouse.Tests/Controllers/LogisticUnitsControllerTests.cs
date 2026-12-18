using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;
using Warehouse.Api.Controllers;
using Warehouse.Application.DTOs.LogisticUnitEvents;
using Warehouse.Application.Interfaces.Services;

namespace Warehouse.Tests.Controllers;

// Testuję, jak kontroler jednostek logistycznych reaguje na anulowanie żądania historii.
public class LogisticUnitsControllerTests
{
    // Sprawdzam, czy przy już anulowanym żądaniu w ogóle nie wołam serwisu i zwracam 499.
    [Fact]
    public async Task GetEvents_RequestAlreadyCanceled_SkipsReadAndReturns499()
    {
        var service = new Mock<ILogisticUnitService>(MockBehavior.Strict);
        var controller = new LogisticUnitsController(service.Object);

        var response = await controller.GetEvents(
            26, new LogisticUnitEventListQuery(), new CancellationToken(canceled: true));

        var result = Assert.IsType<StatusCodeResult>(response.Result);
        Assert.Equal(StatusCodes.Status499ClientClosedRequest, result.StatusCode);
        service.VerifyNoOtherCalls();
    }

    // Sprawdzam, czy rozłączenie klienta w trakcie odczytu kończy się kodem 499.
    [Fact]
    public async Task GetEvents_ClientDisconnectsDuringRead_Returns499()
    {
        using var request = new CancellationTokenSource();
        var query = new LogisticUnitEventListQuery();
        var service = new Mock<ILogisticUnitService>();
        // Symuluję, że klient anuluje żądanie dokładnie w chwili, gdy serwis czyta dane.
        service.Setup(x => x.GetEventsPageAsync(26, query, request.Token))
            .Callback(() => request.Cancel())
            .ThrowsAsync(new OperationCanceledException(request.Token));
        var controller = new LogisticUnitsController(service.Object);

        var response = await controller.GetEvents(26, query, request.Token);

        var result = Assert.IsType<StatusCodeResult>(response.Result);
        Assert.Equal(StatusCodes.Status499ClientClosedRequest, result.StatusCode);
    }

    // Sprawdzam, czy wewnętrzne anulowanie (nie od klienta) leci dalej do obsługi wyjątków.
    [Fact]
    public async Task GetEvents_InternalCancellation_PropagatesToExceptionHandler()
    {
        var query = new LogisticUnitEventListQuery();
        var service = new Mock<ILogisticUnitService>();
        service.Setup(x => x.GetEventsPageAsync(26, query, CancellationToken.None))
            .ThrowsAsync(new OperationCanceledException());
        var controller = new LogisticUnitsController(service.Object);

        await Assert.ThrowsAsync<OperationCanceledException>(() =>
            controller.GetEvents(26, query, CancellationToken.None));
    }
}
