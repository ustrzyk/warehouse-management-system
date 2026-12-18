
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.ProductBatches;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IProductBatchService
{
    // Pobieram dane.
    Task<PagedResult<ProductBatchDto>> GetPageAsync(
        ProductBatchListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<ProductBatchDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Tworzę dane.
    Task<ProductBatchDto> CreateAsync(
        CreateProductBatchRequest request,
        CancellationToken cancellationToken);

    // Aktualizuję dane.
    Task<ProductBatchDto?> UpdateAsync(
        int id,
        UpdateProductBatchRequest request,
        CancellationToken cancellationToken);

    // Obsługuję dane.
    Task<bool> DeactivateAsync(
        int id,
        CancellationToken cancellationToken);
}
