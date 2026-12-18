using Microsoft.AspNetCore.Authorization;

namespace Warehouse.Api.Authentication;

// Pilnuję, żeby użytkownik z hasłem tymczasowym najpierw je zmienił.
public sealed class PasswordChangeRequiredMiddleware
{
    private readonly RequestDelegate _next;

    public PasswordChangeRequiredMiddleware(
        RequestDelegate next)
    {
        _next = next;
    }

    // Sprawdzam flagę z tokenu i metadane endpointu przed przepuszczeniem żądania.
    public async Task InvokeAsync(HttpContext context)
    {
        var endpoint = context.GetEndpoint();

        var mustChangePassword =
            context.Items.TryGetValue(
                typeof(PasswordChangeRequiredMiddleware),
                out var value)
            && value is true;

        var allowsPasswordChangeRequired =
            endpoint?.Metadata.GetMetadata<
                AllowPasswordChangeRequiredAttribute>()
            is not null;

        var allowsAnonymous =
            endpoint?.Metadata.GetMetadata<IAllowAnonymous>()
            is not null;

        // Zwracam 403, gdy hasło trzeba zmienić, a endpoint tego nie dopuszcza.
        if (context.User.Identity?.IsAuthenticated == true
            && mustChangePassword
            && !allowsPasswordChangeRequired
            && !allowsAnonymous)
        {
            context.Response.StatusCode =
                StatusCodes.Status403Forbidden;

            await context.Response.WriteAsJsonAsync(new
            {
                Code = "PASSWORD_CHANGE_REQUIRED",
                Message =
                    "You must change your password " +
                    "before accessing the system."
            });

            return;
        }

        await _next(context);
    }
}
