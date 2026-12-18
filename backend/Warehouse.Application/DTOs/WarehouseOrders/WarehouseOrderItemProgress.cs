using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.DTOs.WarehouseOrders;

// Postęp kompletacji pozycji: ile zamówiono, a ile już pobrano.
public record WarehouseOrderItemProgress(
    int WarehouseOrderItemId,
    decimal QuantityRequested,
    decimal QuantityPicked
);
