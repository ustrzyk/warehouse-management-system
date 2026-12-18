
using Warehouse.Application.DTOs.Stock;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IStockAvailabilityRepository
{
    // Pobieram dane.
    Task<(
        IReadOnlyList<StockAvailabilityDto> Items,
        int TotalCount)> GetPageAsync(
            StockAvailabilityQuery query,
            CancellationToken cancellationToken);
}
