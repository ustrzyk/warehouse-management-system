using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.DTOs.Products;

// Produkt spłaszczony razem z danymi kategorii i jednostki miary.
public record ProductDto(
    int Id,
    string Code,
    string Name,
    string? Description,
    string? Ean,
    int ProductCategoryId,
    string ProductCategoryCode,
    string ProductCategoryName,
    int UnitOfMeasureId,
    string UnitOfMeasureCode,
    string UnitOfMeasureName,
    string UnitOfMeasureSymbol,
    bool IsActive
);
