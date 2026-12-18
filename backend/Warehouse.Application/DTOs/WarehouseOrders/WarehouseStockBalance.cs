using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.DTOs.WarehouseOrders;

// Stan produktu (opcjonalnie partii) w magazynie, którym sprawdzam pokrycie zamówienia.
public record WarehouseStockBalance(
    int ProductId,
    int? ProductBatchId,
    decimal Quantity
);
