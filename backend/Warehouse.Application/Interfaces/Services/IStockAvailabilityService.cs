
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Stock;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje do sprawdzania dostępności towaru.
public interface IStockAvailabilityService
{
    // Pobieram stronę wyników dla dostępności towaru.
    Task<PagedResult<StockAvailabilityDto>> GetPageAsync(
        StockAvailabilityQuery query,
        CancellationToken cancellationToken);
}
