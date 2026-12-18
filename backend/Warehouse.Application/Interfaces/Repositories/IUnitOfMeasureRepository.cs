using Warehouse.Application.DTOs.UnitsOfMeasure;
using Warehouse.Domain.Entities;

namespace Warehouse.Application.Interfaces.Repositories;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IUnitOfMeasureRepository
{
    // Pobieram dane.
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

    // Obsługuję dane.
    Task<bool> CodeExistsAsync(
        string code,
        int? excludeId,
        CancellationToken cancellationToken);

    // Tworzę dane.
    Task AddAsync(
        UnitOfMeasure unit,
        CancellationToken cancellationToken);

    // Zapisuję dane.
    Task SaveChangesAsync(
        CancellationToken cancellationToken);
}