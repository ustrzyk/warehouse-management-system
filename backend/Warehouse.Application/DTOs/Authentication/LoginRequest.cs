
using System.ComponentModel.DataAnnotations;

namespace Warehouse.Application.DTOs.Authentication;

// Dane logowania: e-mail i hasło.
public class LoginRequest
{
    [Required]
    [EmailAddress]
    public string Email { get; set; } = string.Empty;

    [Required]
    public string Password { get; set; } = string.Empty;
}

