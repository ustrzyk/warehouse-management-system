
using Microsoft.AspNetCore.Identity;

namespace Warehouse.Infrastructure.Identity;

// Obsługuję część odpowiedzialną za magazynów.
public class ApplicationUser : IdentityUser
{
    public string FullName { get; set; }
        = string.Empty;

    public bool IsActive { get; set; } = true;

    public bool MustChangePassword { get; set; }
        = false;
}
