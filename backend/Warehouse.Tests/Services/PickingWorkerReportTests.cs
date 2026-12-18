using Moq;
using Xunit;
using Warehouse.Application.DTOs.Picking;
using Warehouse.Application.Interfaces.Repositories;
using Warehouse.Application.Services;

namespace Warehouse.Tests.Services;

// Testy raportu wydajności pracowników kompletacji.
public sealed class PickingWorkerReportTests
{
    // Sprawdzam, że serwis przekazuje stronicowane statystyki pracownika bez zapisu do bazy.
    [Fact]
    public async Task GetWorkerReport_ReturnsPagedStatistics()
    {
        var repository = new Mock<IPickingRepository>();
        var orderRepository = new Mock<IWarehouseOrderRepository>();
        var service = new PickingService(repository.Object, orderRepository.Object);

        var query = new PickingWorkerReportQuery
        {
            WarehouseId = 1,
            Page = 1,
            PageSize = 10
        };

        var timestamp = DateTime.UtcNow;

        // Przygotowuję jednego pracownika: 15 operacji, 3 zamówienia, 7 produktów.
        IReadOnlyList<PickingWorkerReportItemDto> items =
            new List<PickingWorkerReportItemDto>
            {
                new(
                    "worker-001",
                    "worker01",
                    "Pracownik testowy",
                    15,
                    3,
                    7,
                    timestamp.AddHours(-2),
                    timestamp)
            };

        repository
            .Setup(x => x.GetWorkerReportPageAsync(
                query,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((items, 1));

        var result = await service.GetWorkerReportPageAsync(
            query,
            CancellationToken.None);

        Assert.Equal(1, result.TotalCount);
        Assert.Equal(1, result.Page);
        Assert.Equal(10, result.PageSize);

        var worker = Assert.Single(result.Items);

        Assert.Equal("worker-001", worker.UserId);
        Assert.Equal(15, worker.OperationCount);
        Assert.Equal(3, worker.OrderCount);
        Assert.Equal(7, worker.ProductCount);

        repository.Verify(
            x => x.GetWorkerReportPageAsync(
                query,
                It.IsAny<CancellationToken>()),
            Times.Once);

        // Raport tylko czyta dane, więc nic nie powinno być zapisywane.
        repository.Verify(
            x => x.SaveChangesAsync(
                It.IsAny<CancellationToken>()),
            Times.Never);
    }

    // Upewniam się, że przy braku danych dostaję pusty raport z zerową liczbą wyników.
    [Fact]
    public async Task GetWorkerReport_NoData_ReturnsEmptyResult()
    {
        var repository = new Mock<IPickingRepository>();
        var orderRepository = new Mock<IWarehouseOrderRepository>();
        var service = new PickingService(repository.Object, orderRepository.Object);
        var query = new PickingWorkerReportQuery();

        repository
            .Setup(x => x.GetWorkerReportPageAsync(
                query,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((
                (IReadOnlyList<PickingWorkerReportItemDto>)
                    Array.Empty<PickingWorkerReportItemDto>(),
                0));

        var result = await service.GetWorkerReportPageAsync(
            query,
            CancellationToken.None);

        Assert.Empty(result.Items);
        Assert.Equal(0, result.TotalCount);
    }
}
