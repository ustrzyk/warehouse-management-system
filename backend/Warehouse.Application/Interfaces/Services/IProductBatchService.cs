
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.ProductBatches;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje do obsługi partii produktów.
public interface IProductBatchService
{
    // Pobieram stronę wyników dla partii produktów.
    Task<PagedResult<ProductBatchDto>> GetPageAsync(
        ProductBatchListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<ProductBatchDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Tworzę nowy wpis dotyczący partii produktów.
    Task<ProductBatchDto> CreateAsync(
        CreateProductBatchRequest request,
        CancellationToken cancellationToken);

    // Aktualizuję dane.
    Task<ProductBatchDto?> UpdateAsync(
        int id,
        UpdateProductBatchRequest request,
        CancellationToken cancellationToken);

    // Przetwarzam dane dotyczące partii produktów.
    Task<bool> DeactivateAsync(
        int id,
        CancellationToken cancellationToken);
}
