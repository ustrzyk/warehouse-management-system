
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.ProductCategories;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje do obsługi kategorii produktów.
public interface IProductCategoryService
{
    // Pobieram stronę wyników dla kategorii produktów.
    Task<PagedResult<ProductCategoryDto>> GetPageAsync(
        ProductCategoryListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<ProductCategoryDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Tworzę nowy wpis dotyczący kategorii produktów.
    Task<ProductCategoryDto> CreateAsync(
        CreateProductCategoryRequest request,
        CancellationToken cancellationToken);

    // Aktualizuję dane.
    Task<ProductCategoryDto?> UpdateAsync(
        int id,
        UpdateProductCategoryRequest request,
        CancellationToken cancellationToken);

    // Przetwarzam dane dotyczące kategorii produktów.
    Task<bool> DeactivateAsync(
        int id,
        CancellationToken cancellationToken);
}
