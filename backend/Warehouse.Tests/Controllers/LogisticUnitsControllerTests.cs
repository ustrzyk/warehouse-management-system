using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;
using Warehouse.Api.Controllers;
using Warehouse.Application.DTOs.LogisticUnitEvents;
using Warehouse.Application.Interfaces.Services;

namespace Warehouse.Tests.Controllers;

public class LogisticUnitsControllerTests
{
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

    [Fact]
    public async Task GetEvents_ClientDisconnectsDuringRead_Returns499()
    {
        using var request = new CancellationTokenSource();
        var query = new LogisticUnitEventListQuery();
        var service = new Mock<ILogisticUnitService>();
        service.Setup(x => x.GetEventsPageAsync(26, query, request.Token))
            .Callback(() => request.Cancel())
            .ThrowsAsync(new OperationCanceledException(request.Token));
        var controller = new LogisticUnitsController(service.Object);

        var response = await controller.GetEvents(26, query, request.Token);

        var result = Assert.IsType<StatusCodeResult>(response.Result);
        Assert.Equal(StatusCodes.Status499ClientClosedRequest, result.StatusCode);
    }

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
