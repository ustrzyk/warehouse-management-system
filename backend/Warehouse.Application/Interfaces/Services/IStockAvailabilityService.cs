
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Stock;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IStockAvailabilityService
{
    // Pobieram dane.
    Task<PagedResult<StockAvailabilityDto>> GetPageAsync(
        StockAvailabilityQuery query,
        CancellationToken cancellationToken);
}
