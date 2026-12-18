using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.DTOs.ProductBatches;

// Partia w postaci zwracanej do klienta, z kodem i nazwą produktu.
public record ProductBatchDto(
    int Id,
    int ProductId,
    string ProductCode,
    string ProductName,
    string BatchNumber,
    DateOnly? ProductionDate,
    DateOnly? ExpirationDate,
    bool IsActive
);
