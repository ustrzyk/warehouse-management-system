using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.DTOs.Warehouses;

// Magazyn zwracany do klienta.
public record WarehouseDto(
    int Id,
    string Code,
    string Name,
    bool IsActive
);
