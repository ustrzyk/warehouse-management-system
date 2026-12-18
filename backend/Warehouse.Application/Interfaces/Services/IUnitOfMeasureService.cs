using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.UnitsOfMeasure;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje do obsługi jednostek miary.
public interface IUnitOfMeasureService
{
    // Pobieram stronę wyników dla jednostek miary.
    Task<PagedResult<UnitOfMeasureDto>> GetPageAsync(
        UnitOfMeasureListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<UnitOfMeasureDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Tworzę nowy wpis dotyczący jednostek miary.
    Task<UnitOfMeasureDto> CreateAsync(
        CreateUnitOfMeasureRequest request,
        CancellationToken cancellationToken);

    // Aktualizuję dane.
    Task<UnitOfMeasureDto?> UpdateAsync(
        int id,
        UpdateUnitOfMeasureRequest request,
        CancellationToken cancellationToken);

    // Przetwarzam dane dotyczące jednostek miary.
    Task<bool> DeactivateAsync(
        int id,
        CancellationToken cancellationToken);
}