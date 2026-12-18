
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Products;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IProductService
{
    // Pobieram dane.
    Task<PagedResult<ProductDto>> GetPageAsync(
        ProductListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<ProductDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Tworzę dane.
    Task<ProductDto> CreateAsync(
        CreateProductRequest request,
        CancellationToken cancellationToken);

    // Aktualizuję dane.
    Task<ProductDto?> UpdateAsync(
        int id,
        UpdateProductRequest request,
        CancellationToken cancellationToken);

    // Obsługuję dane.
    Task<bool> DeactivateAsync(
        int id,
        CancellationToken cancellationToken);
}
