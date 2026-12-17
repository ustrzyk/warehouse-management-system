using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.DTOs.WarehouseOrders;

public record WarehouseOrderItemDto(
    int Id,
    int WarehouseOrderId,
    int ProductId,
    string ProductCode,
    string ProductName,
    string UnitOfMeasureSymbol,
    int? ProductBatchId,
    string? BatchNumber,
    decimal QuantityRequested
);
