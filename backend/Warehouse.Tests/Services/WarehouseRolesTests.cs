
using Warehouse.Infrastructure.Identity;
using Xunit;

namespace Warehouse.Tests.Services;

public class WarehouseRolesTests
{
    [Theory]
    [InlineData(WarehouseRoles.Administrator)]
    [InlineData(WarehouseRoles.Manager)]
    [InlineData(WarehouseRoles.WarehouseWorker)]
    public void LogisticsOperators_IncludesAllThreeRoles(
        string role)
    {
        var permittedRoles =
            WarehouseRoles.LogisticsOperators.Split(',');

        Assert.Contains(role, permittedRoles);
    }

    [Theory]
    [InlineData(WarehouseRoles.Administrator)]
    [InlineData(WarehouseRoles.Manager)]
    public void OrderManagers_IncludesManagersAndAdmins(
        string role)
    {
        var permittedRoles =
            WarehouseRoles.OrderManagers.Split(',');

        Assert.Contains(role, permittedRoles);
    }

    [Fact]
    public void WarehouseWorker_CannotManageOrders()
    {
        var permittedRoles =
            WarehouseRoles.OrderManagers.Split(',');

        Assert.DoesNotContain(
            WarehouseRoles.WarehouseWorker,
            permittedRoles);
    }

    [Fact]
    public void WarehouseWorker_CannotEditCatalog()
    {
        var permittedRoles =
            WarehouseRoles.CatalogEditors.Split(',');

        Assert.DoesNotContain(
            WarehouseRoles.WarehouseWorker,
            permittedRoles);
    }
}
