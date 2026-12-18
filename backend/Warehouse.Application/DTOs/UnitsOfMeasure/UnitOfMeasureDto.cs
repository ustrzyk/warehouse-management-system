using System;
using System.Collections.Generic;
using System.Text;

namespace Warehouse.Application.DTOs.UnitsOfMeasure;

// Jednostka miary zwracana do klienta.
public record UnitOfMeasureDto(
    int Id,
    string Code,
    string Name,
    string Symbol,
    bool IsActive
);