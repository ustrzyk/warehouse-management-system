
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Warehouse.Api.Authentication;
using Warehouse.Application.DTOs.Authentication;
using Warehouse.Application.Interfaces.Services;
using Warehouse.Domain.Entities;
using Warehouse.Domain.Enums;
using Warehouse.Infrastructure.Identity;

namespace Warehouse.Api.Controllers;

// Obsługuję logowanie, dane bieżącego użytkownika i zmianę hasła.
[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly UserManager<ApplicationUser>
        _userManager;

    private readonly JwtTokenService
        _jwtTokenService;

    private readonly IUserSecurityAuditService
        _securityAudit;

    public AuthController(
        UserManager<ApplicationUser> userManager,
        JwtTokenService jwtTokenService,
        IUserSecurityAuditService securityAudit)
    {
        _userManager = userManager;
        _jwtTokenService = jwtTokenService;
        _securityAudit = securityAudit;
    }

    // Loguję użytkownika po e-mailu i haśle, a każdą próbę zapisuję w audycie.
    [AllowAnonymous]
    [HttpPost("login")]
    public async Task<ActionResult<LoginResponse>> Login(
        [FromBody] LoginRequest request)
    {
        var user = await _userManager.FindByEmailAsync(
            request.Email.Trim());

        // Nieistniejące konto.
        if (user is null)
        {
            await RecordSecurityEventAsync(
                UserAuditEventType.LoginFailed,
                null,
                note: "Unknown account.");

            return Unauthorized();
        }

        // Konto nieaktywne.
        if (!user.IsActive)
        {
            await RecordSecurityEventAsync(
                UserAuditEventType.LoginBlocked,
                user,
                note: "Account inactive.");

            return Unauthorized();
        }

        // Konto zablokowane przez Identity.
        if (await _userManager.IsLockedOutAsync(user))
        {
            await RecordSecurityEventAsync(
                UserAuditEventType.LoginBlocked,
                user,
                note: "Account locked.");

            return Unauthorized();
        }

        // Przy złym haśle zwiększam licznik błędów, co może zablokować konto.
        var validPassword =
            await _userManager.CheckPasswordAsync(
                user,
                request.Password);

        if (!validPassword)
        {
            var failedResult =
                await _userManager.AccessFailedAsync(user);

            await RecordSecurityEventAsync(
                UserAuditEventType.LoginFailed,
                user,
                note: "Invalid credentials.");

            if (failedResult.Succeeded &&
                await _userManager.IsLockedOutAsync(user))
            {
                await RecordSecurityEventAsync(
                    UserAuditEventType.AccountLocked,
                    user,
                    note: "Automatic login lockout.");
            }

            return Unauthorized();
        }

        // Po udanym logowaniu zeruję licznik nieudanych prób.
        var resetResult =
            await _userManager
                .ResetAccessFailedCountAsync(user);

        if (!resetResult.Succeeded)
        {
            return StatusCode(
                500,
                "Unable to update login state.");
        }

        var response =
            await _jwtTokenService.CreateAsync(user);

        await RecordSecurityEventAsync(
            UserAuditEventType.LoginSucceeded,
            user,
            actorVerified: true,
            note: user.MustChangePassword
                ? "Login successful. Password change required."
                : "Login successful.");

        return Ok(response);
    }

    // Zwracam profil i role zalogowanego użytkownika.
    [Authorize]
    [AllowPasswordChangeRequired]
    [HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        var userId = User.FindFirstValue(
            ClaimTypes.NameIdentifier);

        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        var user =
            await _userManager.FindByIdAsync(userId);

        if (user is null || !user.IsActive)
            return Unauthorized();

        var roles =
            await _userManager.GetRolesAsync(user);

        return Ok(new
        {
            user.Id,
            user.Email,
            user.FullName,
            user.MustChangePassword,
            Roles = roles
        });
    }

    // Zmieniam hasło zalogowanego użytkownika i zdejmuję flagę hasła tymczasowego.
    [Authorize]
    [AllowPasswordChangeRequired]
    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword(
        [FromBody] ChangePasswordRequest request)
    {
        var userId = User.FindFirstValue(
            ClaimTypes.NameIdentifier);

        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        var user =
            await _userManager.FindByIdAsync(userId);

        if (user is null || !user.IsActive)
            return Unauthorized();

        // Odrzucam nowe hasło identyczne z obecnym.
        if (request.CurrentPassword == request.NewPassword)
        {
            await RecordSecurityEventAsync(
                UserAuditEventType.PasswordChangeFailed,
                user,
                actorVerified: true,
                note: "New password matches current password.");

            return BadRequest(new
            {
                Errors = new[]
                {
                    "New password must be different " +
                    "from the current password."
                }
            });
        }

        // Zdejmuję flagę przed zmianą hasła, żeby zapisała się razem z nowym hasłem.
        var previousMustChangePassword =
            user.MustChangePassword;

        user.MustChangePassword = false;

        var result =
            await _userManager.ChangePasswordAsync(
                user,
                request.CurrentPassword,
                request.NewPassword);

        if (!result.Succeeded)
        {
            // Przywracam poprzednią flagę, bo Identity odrzuciło zmianę.
            user.MustChangePassword =
                previousMustChangePassword;

            await RecordSecurityEventAsync(
                UserAuditEventType.PasswordChangeFailed,
                user,
                actorVerified: true,
                note: "Password change rejected by Identity.");

            return BadRequest(new
            {
                Errors = result.Errors
                    .Select(x => x.Description)
                    .ToArray()
            });
        }

        await RecordSecurityEventAsync(
            UserAuditEventType.PasswordChanged,
            user,
            actorVerified: true,
            note: previousMustChangePassword
                ? "Temporary password replaced. Sessions revoked."
                : "Password changed. Sessions revoked.");

        return NoContent();
    }

    // Zapisuję zdarzenie bezpieczeństwa; wykonawcę podaję tylko, gdy jest potwierdzony.
    private Task RecordSecurityEventAsync(
        UserAuditEventType eventType,
        ApplicationUser? user,
        bool actorVerified = false,
        string? note = null)
    {
        var auditEvent = new UserAuditEvent
        {
            EventType = eventType,

            OccurredAtUtc = DateTime.UtcNow,

            PerformedByUserId =
                actorVerified && user is not null
                    ? user.Id
                    : string.Empty,

            PerformedByEmail =
                actorVerified
                    ? user?.Email
                    : null,

            TargetUserId =
                user?.Id ?? string.Empty,

            TargetUserEmail =
                user?.Email ?? string.Empty,

            TargetUserFullName =
                user?.FullName ?? string.Empty,

            PreviousValue = null,
            NewValue = null,
            Note = note
        };

        return _securityAudit.RecordAsync(auditEvent);
    }
}
