
using System.ComponentModel.DataAnnotations;

namespace Warehouse.Application.DTOs.Users;

// Nowa rola, którą nadaję użytkownikowi.
public class ChangeUserRoleRequest
{
    [Required]
    public string Role { get; set; } = string.Empty;
}
