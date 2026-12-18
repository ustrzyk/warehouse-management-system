
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Stock;
using Warehouse.Application.Interfaces.Repositories;
using Warehouse.Application.Interfaces.Services;

namespace Warehouse.Application.Services;

// Obsługuję reguły biznesowe dostępności towaru.
public class StockAvailabilityService
    : IStockAvailabilityService
{
    private readonly IStockAvailabilityRepository _repository;

    public StockAvailabilityService(
        IStockAvailabilityRepository repository)
    {
        _repository = repository;
    }

    // Pobieram stronę wyników dla dostępności towaru.
    public async Task<PagedResult<StockAvailabilityDto>> GetPageAsync(
        StockAvailabilityQuery query,
        CancellationToken cancellationToken)
    {
        var (items, totalCount) =
            await _repository.GetPageAsync(
                query, cancellationToken);

        return new PagedResult<StockAvailabilityDto>(
            items,
            totalCount,
            query.Page,
            query.PageSize);
    }
}
