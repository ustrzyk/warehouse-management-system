
using System.ComponentModel.DataAnnotations;

namespace Warehouse.Application.DTOs.Users;

// Włączam albo wyłączam konto; nullable, żeby wymusić jawne podanie wartości.
public class SetUserActiveRequest
{
    [Required]
    public bool? IsActive { get; set; }
}
