
using Warehouse.Application.DTOs.Stock;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje do sprawdzania dostępności towaru.
public interface IStockAvailabilityRepository
{
    // Pobieram stronę wyników dla dostępności towaru.
    Task<(
        IReadOnlyList<StockAvailabilityDto> Items,
        int TotalCount)> GetPageAsync(
            StockAvailabilityQuery query,
            CancellationToken cancellationToken);
}
