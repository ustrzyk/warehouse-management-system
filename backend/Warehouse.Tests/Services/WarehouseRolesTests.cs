
using Warehouse.Infrastructure.Identity;
using Xunit;

namespace Warehouse.Tests.Services;

// Testy zestawów ról, którymi zabezpieczam endpointy magazynu.
public class WarehouseRolesTests
{
    // Sprawdzam, że operacje logistyczne są dostępne dla każdej z trzech ról.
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

    // Upewniam się, że zamówieniami mogą zarządzać kierownik i administrator.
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

    // Sprawdzam, że zwykły magazynier nie ma uprawnień do zarządzania zamówieniami.
    [Fact]
    public void WarehouseWorker_CannotManageOrders()
    {
        var permittedRoles =
            WarehouseRoles.OrderManagers.Split(',');

        Assert.DoesNotContain(
            WarehouseRoles.WarehouseWorker,
            permittedRoles);
    }

    // Weryfikuję, że magazynier nie może edytować katalogu produktów.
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
