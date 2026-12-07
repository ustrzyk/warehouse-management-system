namespace Warehouse.Application.DTOs.Authentication;

public record LoginResponse(
    string AccessToken,
    string TokenType,
    DateTime ExpiresAtUtc,
    string FullName,
    IReadOnlyList<string> Roles,
    bool MustChangePassword = false
);
