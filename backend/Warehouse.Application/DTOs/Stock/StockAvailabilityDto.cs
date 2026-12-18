
namespace Warehouse.Application.DTOs.Stock;

// Dostępność produktu w magazynie: stan fizyczny, zarezerwowany i wolny.
public record StockAvailabilityDto(
    int WarehouseId,
    string WarehouseCode,
    int ProductId,
    string ProductCode,
    string ProductName,
    string UnitSymbol,
    decimal PhysicalQuantity,
    decimal OutstandingQuantity,
    decimal FreeQuantity
);
