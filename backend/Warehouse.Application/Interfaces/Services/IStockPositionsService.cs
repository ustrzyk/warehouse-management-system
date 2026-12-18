using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Stock;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IStockPositionsService
{
    // Pobieram dane.
    Task<PagedResult<StockPositionDto>> GetPageAsync(
        StockPositionQuery query,
        CancellationToken cancellationToken);
}