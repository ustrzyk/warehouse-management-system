
using System.Data;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Users;
using Warehouse.Domain.Entities;
using Warehouse.Domain.Enums;
using Warehouse.Infrastructure.Identity;
using Warehouse.Infrastructure.Persistence;

namespace Warehouse.Api.Controllers;

// // Udostępniam operacje administracyjne dotyczące użytkowników.
[ApiController]
[Route("api/users")]
[Authorize(Roles = WarehouseRoles.Administrator)]
public class UsersController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly RoleManager<IdentityRole> _roleManager;
    private readonly WarehouseDbContext _db;
    private readonly IConfiguration _configuration;

    public UsersController(
        UserManager<ApplicationUser> userManager,
        RoleManager<IdentityRole> roleManager,
        WarehouseDbContext db,
        IConfiguration configuration)
    {
        _userManager = userManager;
        _roleManager = roleManager;
        _db = db;
        _configuration = configuration;
    }

    // Pobieram stronę wyników dla systemu magazynowego.
    [HttpGet]
    public async Task<ActionResult<PagedResult<UserDto>>> GetPage(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20)
    {
        if (page < 1 || pageSize < 1 || pageSize > 100)
        {
            return BadRequest(
                "Page must be >= 1 and pageSize between 1 and 100.");
        }

        long offset = (long)(page - 1) * pageSize;

        if (offset > int.MaxValue)
            return BadRequest("Page offset is too large.");

        var query = _userManager.Users
            .AsNoTracking()
            .OrderBy(x => x.Email)
            .ThenBy(x => x.Id);

        var totalCount = await query.CountAsync();

        var users = await query
            .Skip((int)offset)
            .Take(pageSize)
            .ToListAsync();

        var items = new List<UserDto>();

        foreach (var user in users)
            items.Add(await ToDtoAsync(user));

        return Ok(new PagedResult<UserDto>(
            items,
            totalCount,
            page,
            pageSize));
    }

    // Pobieram dane po identyfikatorze.
    [HttpGet("{id}")]
    public async Task<ActionResult<UserDto>> GetById(
        string id)
    {
        var user = await _userManager.FindByIdAsync(id);

        if (user is null)
            return NotFound();

        return Ok(await ToDtoAsync(user));
    }

    // Tworzę nowy wpis dotyczący systemu magazynowego.
    [HttpPost]
    public Task<IActionResult> Create(
        [FromBody] CreateUserRequest request)
    {
        return ExecuteInTransactionAsync(async () =>
        {
            var role = request.Role.Trim();

            if (!IsSupportedRole(role))
                return BadRequest("Invalid warehouse role.");

            if (!await _roleManager.RoleExistsAsync(role))
                return StatusCode(500, "Required role is missing.");

            var email = request.Email.Trim();

            if (await _userManager.FindByEmailAsync(email)
                is not null)
            {
                return Conflict(
                    "Użytkownik o podanym adresie e-mail już istnieje.");
            }

            var user = new ApplicationUser
            {
                UserName = email,
                Email = email,
                EmailConfirmed = false,
                FullName = request.FullName.Trim(),
                IsActive = true,
                LockoutEnabled = true,
                MustChangePassword = true
            };

            var createResult = await _userManager.CreateAsync(
                user,
                request.Password);

            if (!createResult.Succeeded)
                return IdentityErrorResult(createResult);

            var roleResult = await _userManager.AddToRoleAsync(
                user,
                role);

            if (!roleResult.Succeeded)
            {
                return StatusCode(
                    500,
                    "Role assignment failed.");
            }

            AddAuditEvent(
                UserAuditEventType.UserCreated,
                user,
                newValue: role,
                note: "Created account with temporary password.");

            return CreatedAtAction(
                nameof(GetById),
                new { id = user.Id },
                await ToDtoAsync(user));
        });
    }

    // Aktualizuję rolę.
    [HttpPut("{id}/role")]
    public Task<IActionResult> ChangeRole(
        string id,
        [FromBody] ChangeUserRoleRequest request)
    {
        return ExecuteInTransactionAsync(async () =>
        {
            var role = request.Role.Trim();

            if (!IsSupportedRole(role))
                return BadRequest("Invalid warehouse role.");

            if (!await _roleManager.RoleExistsAsync(role))
                return StatusCode(500, "Required role is missing.");

            var user = await _userManager.FindByIdAsync(id);

            if (user is null)
                return NotFound();

            var currentRoles =
                await _userManager.GetRolesAsync(user);

            if (currentRoles.Count == 1 &&
                currentRoles[0] == role)
            {
                return Ok(await ToDtoAsync(user));
            }

            if (IsCurrentUser(user))
            {
                return Conflict(
                    "You cannot change your own administrator role.");
            }

            var isAdministrator = currentRoles.Contains(
                WarehouseRoles.Administrator);

            if (isAdministrator &&
                role != WarehouseRoles.Administrator)
            {
                if (IsBootstrapAdministrator(user))
                {
                    return Conflict(
                        "Bootstrap administrator role is protected.");
                }

                if (user.IsActive &&
                    await IsLastActiveAdminAsync())
                {
                    return Conflict(
                        "Cannot remove the last active administrator.");
                }
            }

            var stampResult = await _userManager
                .UpdateSecurityStampAsync(user);

            if (!stampResult.Succeeded)
            {
                return StatusCode(
                    500,
                    "Token revocation failed.");
            }

            if (currentRoles.Count > 0)
            {
                var removeResult = await _userManager
                    .RemoveFromRolesAsync(
                        user,
                        currentRoles);

                if (!removeResult.Succeeded)
                {
                    return StatusCode(
                        500,
                        "Removing old role failed.");
                }
            }

            var addResult = await _userManager
                .AddToRoleAsync(user, role);

            if (!addResult.Succeeded)
            {
                return StatusCode(
                    500,
                    "Assigning new role failed.");
            }

            AddAuditEvent(
                UserAuditEventType.RoleChanged,
                user,
                previousValue: string.Join(
                    ", ", currentRoles),
                newValue: role,
                note: "User role changed. Sessions revoked.");

            return Ok(await ToDtoAsync(user));
        });
    }

    // Aktualizuję dane.
    [HttpPut("{id}/active")]
    public Task<IActionResult> SetActive(
        string id,
        [FromBody] SetUserActiveRequest request)
    {
        return ExecuteInTransactionAsync(async () =>
        {
            if (request.IsActive is null)
                return BadRequest("isActive is required.");

            var user = await _userManager.FindByIdAsync(id);

            if (user is null)
                return NotFound();

            var newStatus = request.IsActive.Value;

            if (user.IsActive == newStatus)
                return Ok(await ToDtoAsync(user));

            if (!newStatus)
            {
                if (IsCurrentUser(user))
                {
                    return Conflict(
                        "You cannot deactivate your own account.");
                }

                if (IsBootstrapAdministrator(user))
                {
                    return Conflict(
                        "Bootstrap administrator cannot be deactivated.");
                }

                if (await _userManager.IsInRoleAsync(
                    user, WarehouseRoles.Administrator))
                {
                    if (await IsLastActiveAdminAsync())
                    {
                        return Conflict(
                            "Cannot deactivate the last active administrator.");
                    }
                }
            }

            var previousStatus = user.IsActive;

            var stampResult = await _userManager
                .UpdateSecurityStampAsync(user);

            if (!stampResult.Succeeded)
            {
                return StatusCode(
                    500,
                    "Token revocation failed.");
            }

            user.IsActive = newStatus;

            var updateResult =
                await _userManager.UpdateAsync(user);

            if (!updateResult.Succeeded)
            {
                return StatusCode(
                    500,
                    "Updating account failed.");
            }

            AddAuditEvent(
                newStatus
                    ? UserAuditEventType.AccountActivated
                    : UserAuditEventType.AccountDeactivated,
                user,
                previousValue: previousStatus
                    ? "Active"
                    : "Inactive",
                newValue: newStatus
                    ? "Active"
                    : "Inactive",
                note: "Account status changed. Sessions revoked.");

            return Ok(await ToDtoAsync(user));
        });
    }

    // Obsługuję hasło.
    [HttpPost("{id}/reset-password")]
    public Task<IActionResult> ResetPassword(
        string id,
        [FromBody] ResetUserPasswordRequest request)
    {
        return ExecuteInTransactionAsync(async () =>
        {
            var user = await _userManager.FindByIdAsync(id);

            if (user is null)
                return NotFound();

            if (IsCurrentUser(user))
            {
                return Conflict(
                    "Use the change-password endpoint " +
                    "to change your own password.");
            }

            if (IsBootstrapAdministrator(user))
            {
                return Conflict(
                    "Bootstrap administrator password " +
                    "cannot be reset by another account.");
            }

            var token = await _userManager
                .GeneratePasswordResetTokenAsync(user);

            user.MustChangePassword = true;

            var result = await _userManager.ResetPasswordAsync(
                user,
                token,
                request.NewPassword);

            if (!result.Succeeded)
                return IdentityErrorResult(result);

            AddAuditEvent(
                UserAuditEventType.PasswordReset,
                user,
                note: "Temporary password assigned. " +
                      "Password change required. Sessions revoked.");

            return NoContent();
        });
    }

    // Obsługuję użytkownika.
    [HttpPost("{id}/unlock")]
    public Task<IActionResult> UnlockUser(string id)
    {
        return ExecuteInTransactionAsync(async () =>
        {
            var user = await _userManager.FindByIdAsync(id);

            if (user is null)
                return NotFound();

            var resetResult = await _userManager
                .ResetAccessFailedCountAsync(user);

            if (!resetResult.Succeeded)
                return IdentityErrorResult(resetResult);

            var unlockResult = await _userManager
                .SetLockoutEndDateAsync(user, null);

            if (!unlockResult.Succeeded)
                return IdentityErrorResult(unlockResult);

            AddAuditEvent(
                UserAuditEventType.AccountUnlocked,
                user,
                note: "Login lockout and failed attempts cleared.");

            return NoContent();
        });
    }

    // Obsługuję sesję.
    [HttpPost("{id}/revoke-sessions")]
    public Task<IActionResult> RevokeSessions(string id)
    {
        return ExecuteInTransactionAsync(async () =>
        {
            var user = await _userManager.FindByIdAsync(id);

            if (user is null)
                return NotFound();

            if (IsCurrentUser(user))
            {
                return Conflict(
                    "Cannot revoke your own sessions " +
                    "using administrator operations.");
            }

            if (IsBootstrapAdministrator(user))
            {
                return Conflict(
                    "Bootstrap administrator is protected.");
            }

            var result = await _userManager
                .UpdateSecurityStampAsync(user);

            if (!result.Succeeded)
                return IdentityErrorResult(result);

            AddAuditEvent(
                UserAuditEventType.SessionsRevoked,
                user,
                note: "Previously issued sessions revoked.");

            return NoContent();
        });
    }

    // Przetwarzam dane dotyczące systemu magazynowego.
    private async Task<IActionResult> ExecuteInTransactionAsync(
        Func<Task<IActionResult>> operation)
    {
        var strategy = _db.Database
            .CreateExecutionStrategy();

        return await strategy.ExecuteAsync<IActionResult>(
            async () =>
            {
                // Usuwam stan poprzedniej próby.
                _db.ChangeTracker.Clear();

                await using var transaction =
                    await _db.Database.BeginTransactionAsync(
                        IsolationLevel.Serializable);

                var result = await operation();

                if (result is not IStatusCodeActionResult
                    statusResult ||
                    statusResult.StatusCode is not
                        (>= 200 and < 300))
                {
                    await transaction.RollbackAsync();

                    _db.ChangeTracker.Clear();

                    return result;
                }

                // Zapisuję również oczekujące zdarzenia audytowe.
                await _db.SaveChangesAsync();

                await transaction.CommitAsync();

                return result;
            });
    }

    // Tworzę wpis audytowy.
    private void AddAuditEvent(
        UserAuditEventType eventType,
        ApplicationUser targetUser,
        string? previousValue = null,
        string? newValue = null,
        string? note = null)
    {
        var actorId = User.FindFirstValue(
            ClaimTypes.NameIdentifier);

        if (string.IsNullOrWhiteSpace(actorId))
        {
            throw new InvalidOperationException(
                "Authenticated user ID is missing.");
        }

        _db.UserAuditEvents.Add(new UserAuditEvent
        {
            EventType = eventType,
            OccurredAtUtc = DateTime.UtcNow,

            PerformedByUserId = actorId,

            PerformedByEmail = User.FindFirstValue(
                ClaimTypes.Email),

            TargetUserId = targetUser.Id,

            TargetUserEmail =
                targetUser.Email ?? string.Empty,

            TargetUserFullName = targetUser.FullName,

            PreviousValue = previousValue,
            NewValue = newValue,
            Note = note
        });
    }

    private IActionResult IdentityErrorResult(
        IdentityResult result)
    {
        return BadRequest(new
        {
            Errors = result.Errors
                .Select(x => x.Description)
                .ToArray()
        });
    }

    private async Task<UserDto> ToDtoAsync(
        ApplicationUser user)
    {
        var roles = await _userManager.GetRolesAsync(user);

        return new UserDto(
            user.Id,
            user.Email ?? string.Empty,
            user.FullName,
            user.IsActive,
            roles.ToArray(),
            user.MustChangePassword);
    }

    private bool IsCurrentUser(ApplicationUser user)
    {
        var currentUserId = User.FindFirstValue(
            ClaimTypes.NameIdentifier);

        return user.Id == currentUserId;
    }

    private bool IsBootstrapAdministrator(
        ApplicationUser user)
    {
        var bootstrapEmail =
            _configuration["BootstrapAdmin:Email"]?.Trim();

        return !string.IsNullOrWhiteSpace(bootstrapEmail) &&
            string.Equals(
                user.Email,
                bootstrapEmail,
                StringComparison.OrdinalIgnoreCase);
    }

    private async Task<bool> IsLastActiveAdminAsync()
    {
        var admins = await _userManager.GetUsersInRoleAsync(
            WarehouseRoles.Administrator);

        return admins.Count(x => x.IsActive) <= 1;
    }

    private static bool IsSupportedRole(string role)
    {
        return role == WarehouseRoles.Administrator ||
               role == WarehouseRoles.WarehouseWorker ||
               role == WarehouseRoles.Manager;
    }
}
