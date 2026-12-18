using Warehouse.Application.DTOs.UnitsOfMeasure;
using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje do obsługi jednostek miary.
public interface IUnitOfMeasureRepository
{
    // Pobieram stronę wyników dla jednostek miary.
    Task<(IReadOnlyList<UnitOfMeasure> Items, int TotalCount)>
        GetPageAsync(
            UnitOfMeasureListQuery query,
            CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<UnitOfMeasure?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<UnitOfMeasure?> GetTrackedByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Przetwarzam dane dotyczące jednostek miary.
    Task<bool> CodeExistsAsync(
        string code,
        int? excludeId,
        CancellationToken cancellationToken);

    // Dodaję nowy wpis do zapisu.
    Task AddAsync(
        UnitOfMeasure unit,
        CancellationToken cancellationToken);

    // Zapisuję zmiany w bazie danych.
    Task SaveChangesAsync(
        CancellationToken cancellationToken);
}