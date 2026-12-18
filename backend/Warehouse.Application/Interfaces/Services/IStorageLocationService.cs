
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.StorageLocations;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje do obsługi lokalizacji składowania.
public interface IStorageLocationService
{
    // Pobieram stronę wyników dla lokalizacji składowania.
    Task<PagedResult<StorageLocationDto>> GetPageAsync(
        StorageLocationListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<StorageLocationDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Tworzę nowy wpis dotyczący lokalizacji składowania.
    Task<StorageLocationDto> CreateAsync(
        CreateStorageLocationRequest request,
        CancellationToken cancellationToken);

    // Aktualizuję dane.
    Task<StorageLocationDto?> UpdateAsync(
        int id,
        UpdateStorageLocationRequest request,
        CancellationToken cancellationToken);

    // Przetwarzam dane dotyczące lokalizacji składowania.
    Task<bool> DeactivateAsync(
        int id,
        CancellationToken cancellationToken);
}
