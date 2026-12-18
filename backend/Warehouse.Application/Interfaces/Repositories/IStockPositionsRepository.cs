
using Warehouse.Application.DTOs.Stock;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IStockPositionsRepository
{
    // Pobieram dane.
    Task<(IReadOnlyList<StockPositionDto> Items, int TotalCount)>
        GetPageAsync(
            StockPositionQuery query,
            CancellationToken cancellationToken);
}
