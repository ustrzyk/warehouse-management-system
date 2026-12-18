
using Warehouse.Application.DTOs.Products;
using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje do obsługi produktów.
public interface IProductRepository
{
    // Pobieram stronę wyników dla produktów.
    Task<(IReadOnlyList<Product> Items, int TotalCount)>
        GetPageAsync(
            ProductListQuery query,
            CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<Product?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<Product?> GetTrackedByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Przetwarzam dane dotyczące produktów.
    Task<bool> CodeExistsAsync(
        string code,
        int? excludeId,
        CancellationToken cancellationToken);

    // Obsługuję kategorię.
    Task<bool> CategoryIsActiveAsync(
        int categoryId,
        CancellationToken cancellationToken);

    // Obsługuję jednostkę miary.
    Task<bool> UnitIsActiveAsync(
        int unitId,
        CancellationToken cancellationToken);

    // Dodaję nowy wpis do zapisu.
    Task AddAsync(
        Product product,
        CancellationToken cancellationToken);

    // Zapisuję zmiany w bazie danych.
    Task SaveChangesAsync(
        CancellationToken cancellationToken);
}
