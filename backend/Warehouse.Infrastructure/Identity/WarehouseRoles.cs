
namespace Warehouse.Infrastructure.Identity;

// Definiuję role wykorzystywane do autoryzacji.
public static class WarehouseRoles
{
    public const string Administrator = "Administrator";
    public const string Manager = "Manager";
    public const string WarehouseWorker = "WarehouseWorker";

    // Products, categories and batches.
    public const string CatalogEditors =
        Administrator + "," + Manager;

    // Warehouses, zones and storage locations.
    public const string StructureEditors =
        Administrator + "," + Manager;

    // Goods receipts, pallets, movements and picking.
    public const string LogisticsOperators =
        Administrator + "," + Manager + "," + WarehouseWorker;

    // Creating orders, editing items and releasing orders.
    public const string OrderManagers =
        Administrator + "," + Manager;
}
