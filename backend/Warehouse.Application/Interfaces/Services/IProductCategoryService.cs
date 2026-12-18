
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.ProductCategories;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IProductCategoryService
{
    // Pobieram dane.
    Task<PagedResult<ProductCategoryDto>> GetPageAsync(
        ProductCategoryListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<ProductCategoryDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Tworzę dane.
    Task<ProductCategoryDto> CreateAsync(
        CreateProductCategoryRequest request,
        CancellationToken cancellationToken);

    // Aktualizuję dane.
    Task<ProductCategoryDto?> UpdateAsync(
        int id,
        UpdateProductCategoryRequest request,
        CancellationToken cancellationToken);

    // Obsługuję dane.
    Task<bool> DeactivateAsync(
        int id,
        CancellationToken cancellationToken);
}
