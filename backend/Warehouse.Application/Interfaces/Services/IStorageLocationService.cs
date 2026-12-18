
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.StorageLocations;

namespace Warehouse.Application.Interfaces.Services;

// Definiuję operacje potrzebne do obsługi magazynów.
public interface IStorageLocationService
{
    // Pobieram dane.
    Task<PagedResult<StorageLocationDto>> GetPageAsync(
        StorageLocationListQuery query,
        CancellationToken cancellationToken);

    // Pobieram dane po identyfikatorze.
    Task<StorageLocationDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken);

    // Tworzę dane.
    Task<StorageLocationDto> CreateAsync(
        CreateStorageLocationRequest request,
        CancellationToken cancellationToken);

    // Aktualizuję dane.
    Task<StorageLocationDto?> UpdateAsync(
        int id,
        UpdateStorageLocationRequest request,
        CancellationToken cancellationToken);

    // Obsługuję dane.
    Task<bool> DeactivateAsync(
        int id,
        CancellationToken cancellationToken);
}
