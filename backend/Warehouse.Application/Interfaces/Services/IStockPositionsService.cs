using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Stock;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje do pobierania pozycji magazynowych.
public interface IStockPositionsService
{
    // Pobieram stronę wyników dla pozycji magazynowych.
    Task<PagedResult<StockPositionDto>> GetPageAsync(
        StockPositionQuery query,
        CancellationToken cancellationToken);
}