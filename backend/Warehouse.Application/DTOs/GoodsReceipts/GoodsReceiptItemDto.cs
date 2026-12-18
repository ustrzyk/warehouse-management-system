using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.DTOs.GoodsReceipts;

// Pozycja przyjęcia razem z kodem, nazwą produktu i numerem partii.
public record GoodsReceiptItemDto(
    int Id,
    int GoodsReceiptId,
    int ProductId,
    string ProductCode,
    string ProductName,
    int? ProductBatchId,
    string? BatchNumber,
    decimal Quantity
);
