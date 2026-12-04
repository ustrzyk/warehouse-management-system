using Moq;
using Xunit;
using Warehouse.Application.DTOs.LogisticUnitMovements;
using Warehouse.Application.Interfaces.Repositories;
using Warehouse.Application.Services;

namespace Warehouse.Tests.Services;

public sealed class LogisticUnitMovementReportTests
{
    [Fact]
    public async Task GetMovementReport_ReturnsPagedResult()
    {
        var repository =
            new Mock<ILogisticUnitRepository>();

        var service =
            new LogisticUnitService(repository.Object);

        var query =
            new LogisticUnitMovementReportQuery
            {
                WarehouseId = 1,
                Page = 2,
                PageSize = 10
            };

        IReadOnlyList<LogisticUnitMovementReportItemDto>
            items = new List<LogisticUnitMovementReportItemDto>
            {
                new(
                    1,
                    5,
                    "LE-000005",
                    1,
                    "WH01",
                    10,
                    "ZONE-A",
                    "A-01",
                    20,
                    "ZONE-B",
                    "B-01",
                    DateTime.UtcNow,
                    "Zmiana lokalizacji")
            };

        repository
            .Setup(x => x.GetMovementReportPageAsync(
                query,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((items, 11));

        var result =
            await service.GetMovementReportPageAsync(
                query,
                CancellationToken.None);

        Assert.Equal(11, result.TotalCount);
        Assert.Equal(2, result.Page);
        Assert.Equal(10, result.PageSize);

        var movement = Assert.Single(result.Items);

        Assert.Equal(
            "LE-000005",
            movement.LogisticUnitCode);

        Assert.Equal("A-01", movement.FromLocationCode);
        Assert.Equal("B-01", movement.ToLocationCode);

        repository.Verify(
            x => x.GetMovementReportPageAsync(
                query,
                It.IsAny<CancellationToken>()),
            Times.Once);

        repository.Verify(
            x => x.SaveChangesAsync(
                It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task GetMovementReport_NoMovements_ReturnsEmpty()
    {
        var repository =
            new Mock<ILogisticUnitRepository>();

        var service =
            new LogisticUnitService(repository.Object);

        var query =
            new LogisticUnitMovementReportQuery();

        repository
            .Setup(x => x.GetMovementReportPageAsync(
                query,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((
                (IReadOnlyList<LogisticUnitMovementReportItemDto>)
                    Array.Empty<LogisticUnitMovementReportItemDto>(),
                0));

        var result =
            await service.GetMovementReportPageAsync(
                query,
                CancellationToken.None);

        Assert.Empty(result.Items);
        Assert.Equal(0, result.TotalCount);
        Assert.Equal(1, result.Page);
        Assert.Equal(20, result.PageSize);
    }
}