using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.DTOs.Common;

// Wspólny wynik stronicowania: elementy bieżącej strony i łączna liczba rekordów.
public record PagedResult<T>(
    IReadOnlyList<T> Items,
    int TotalCount,
    int Page,
    int PageSize
);
