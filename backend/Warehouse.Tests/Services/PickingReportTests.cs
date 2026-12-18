using Moq;
using Warehouse.Application.DTOs.Picking;
using Warehouse.Application.Interfaces.Repositories;
using Warehouse.Application.Services;
using Xunit;

namespace Warehouse.Tests.Services;

// Testy raportu operacji kompletacji w serwisie pickingu.
public sealed class PickingReportTests
{
    // Sprawdzam, że druga strona raportu zwraca pozycje i poprawne dane stronicowania.
    [Fact]
    public async Task GetReportPageAsync_ReturnsPagedResult()
    {
        var repository = new Mock<IPickingRepository>();

        var orderRepository =
            new Mock<IWarehouseOrderRepository>();

        var service = new PickingService(
            repository.Object,
            orderRepository.Object);

        var query = new PickingReportQuery
        {
            WarehouseId = 1,
            Page = 2,
            PageSize = 10
        };

        IReadOnlyList<PickingReportItemDto> items =
            new List<PickingReportItemDto>
            {
                new(
                    1,
                    5,
                    "ORD-00000005",
                    1,
                    "WH01",
                    "PRD001",
                    "BATCH001",
                    "LE000001",
                    "A-01-01",
                    10m,
                    DateTime.UtcNow)
            };

        // Symuluję 11 wyników w bazie, z czego na tej stronie jest tylko jeden.
        repository
            .Setup(x => x.GetReportPageAsync(
                query,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((items, 11));

        var result = await service.GetReportPageAsync(
            query,
            CancellationToken.None);

        Assert.Equal(11, result.TotalCount);
        Assert.Equal(2, result.Page);
        Assert.Equal(10, result.PageSize);

        var item = Assert.Single(result.Items);

        Assert.Equal("ORD-00000005",
            item.WarehouseOrderNumber);

        Assert.Equal("PRD001", item.ProductCode);

        Assert.Equal(10m, item.Quantity);

        repository.Verify(
            x => x.GetReportPageAsync(
                query,
                It.IsAny<CancellationToken>()),
            Times.Once);

        repository.Verify(
            x => x.SaveChangesAsync(
                It.IsAny<CancellationToken>()),
            Times.Never);
    }

    // Upewniam się, że bez operacji dostaję pusty wynik z domyślnym stronicowaniem.
    [Fact]
    public async Task GetReportPageAsync_NoOperations_ReturnsEmptyResult()
    {
        var repository = new Mock<IPickingRepository>();

        var orderRepository =
            new Mock<IWarehouseOrderRepository>();

        var service = new PickingService(
            repository.Object,
            orderRepository.Object);

        var query = new PickingReportQuery();

        repository
            .Setup(x => x.GetReportPageAsync(
                query,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((
                (IReadOnlyList<PickingReportItemDto>)
                    Array.Empty<PickingReportItemDto>(),
                0));

        var result = await service.GetReportPageAsync(
            query,
            CancellationToken.None);

        Assert.Empty(result.Items);
        Assert.Equal(0, result.TotalCount);
        Assert.Equal(1, result.Page);
        Assert.Equal(20, result.PageSize);
    }
}
