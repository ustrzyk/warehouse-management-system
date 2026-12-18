
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Products;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje do obsługi produktów.
public interface IProductService
{
    // Pobieram stronę wyników dla produktów.
    Task<PagedResult<ProductDto>> GetPageAsync(
        ProductListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<ProductDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Tworzę nowy wpis dotyczący produktów.
    Task<ProductDto> CreateAsync(
        CreateProductRequest request,
        CancellationToken cancellationToken);

    // Aktualizuję dane.
    Task<ProductDto?> UpdateAsync(
        int id,
        UpdateProductRequest request,
        CancellationToken cancellationToken);

    // Przetwarzam dane dotyczące produktów.
    Task<bool> DeactivateAsync(
        int id,
        CancellationToken cancellationToken);
}
