namespace Warehouse.Application.DTOs.Authentication;

// Zwracam po udanym logowaniu token, role i flagę wymuszonej zmiany hasła.
public record LoginResponse(
    string AccessToken,
    string TokenType,
    DateTime ExpiresAtUtc,
    string FullName,
    IReadOnlyList<string> Roles,
    bool MustChangePassword = false
);
