using System.ComponentModel.DataAnnotations;

namespace Warehouse.Application.DTOs.Users;

// Nowe hasło ustawiane użytkownikowi przez administratora.
public sealed class ResetUserPasswordRequest
{
    [Required]
    [StringLength(128, MinimumLength = 12)]
    public string NewPassword { get; set; }
        = string.Empty;

    [Required]
    [Compare(nameof(NewPassword))]
    public string ConfirmPassword { get; set; }
        = string.Empty;
}
