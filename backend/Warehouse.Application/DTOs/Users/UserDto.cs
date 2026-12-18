namespace Warehouse.Application.DTOs.Users;

// Użytkownik z rolami i informacją, czy musi zmienić hasło.
public record UserDto(
    string Id,
    string Email,
    string FullName,
    bool IsActive,
    IReadOnlyList<string> Roles,
    bool MustChangePassword = false
);
