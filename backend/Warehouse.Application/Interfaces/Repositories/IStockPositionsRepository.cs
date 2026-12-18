
using Warehouse.Application.DTOs.Stock;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje do pobierania pozycji magazynowych.
public interface IStockPositionsRepository
{
    // Pobieram stronę wyników dla pozycji magazynowych.
    Task<(IReadOnlyList<StockPositionDto> Items, int TotalCount)>
        GetPageAsync(
            StockPositionQuery query,
            CancellationToken cancellationToken);
}
