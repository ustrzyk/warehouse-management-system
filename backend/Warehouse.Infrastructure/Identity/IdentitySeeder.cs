
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Warehouse.Infrastructure.Identity;

public static class IdentitySeeder
{
    public static async Task SeedAsync(
        IServiceProvider services,
        IConfiguration configuration)
    {
        using var scope = services.CreateScope();

        var roleManager = scope.ServiceProvider
            .GetRequiredService<RoleManager<IdentityRole>>();

        var userManager = scope.ServiceProvider
            .GetRequiredService<UserManager<ApplicationUser>>();

        // Tworzę brakujące role systemowe.
        string[] roles =
        {
            WarehouseRoles.Administrator,
            WarehouseRoles.WarehouseWorker,
            WarehouseRoles.Manager
        };

        foreach (var roleName in roles)
        {
            if (await roleManager.RoleExistsAsync(roleName))
                continue;

            var result = await roleManager.CreateAsync(
                new IdentityRole(roleName));

            EnsureSuccess(
                result,
                $"Tworzenie roli {roleName}");
        }

        // Czytam dane konta administratora z konfiguracji.
        var email = configuration["BootstrapAdmin:Email"]?.Trim();
        var password = configuration["BootstrapAdmin:Password"];

        if (string.IsNullOrWhiteSpace(email) ||
            string.IsNullOrWhiteSpace(password))
        {
            throw new InvalidOperationException(
                "Brak konfiguracji BootstrapAdmin w User Secrets.");
        }

        // Sprawdzam, czy administrator już istnieje.
        var existingUser = await userManager.FindByEmailAsync(email);

        if (existingUser is not null)
        {
            if (!await userManager.IsInRoleAsync(
                existingUser,
                WarehouseRoles.Administrator))
            {
                throw new InvalidOperationException(
                    "Konto BootstrapAdmin istnieje, " +
                    "ale nie ma roli Administrator.");
            }

            // Włączam blokadę konta dla istniejącego administratora.
            if (!await userManager.GetLockoutEnabledAsync(
                existingUser))
            {
                var lockoutResult =
                    await userManager.SetLockoutEnabledAsync(
                        existingUser,
                        true);

                EnsureSuccess(
                    lockoutResult,
                    "Wlaczenie blokowania administratora");
            }
        }
        else
        {
            // Tworzę początkowe konto administratora.
            var admin = new ApplicationUser
            {
                UserName = email,
                Email = email,
                EmailConfirmed = true,
                FullName = "Development Administrator",
                IsActive = true,
                LockoutEnabled = true
            };

            var createResult = await userManager.CreateAsync(
                admin,
                password);

            EnsureSuccess(
                createResult,
                "Tworzenie administratora");

            // Przypisuję rolę Administrator do nowego konta.
            var roleResult = await userManager.AddToRoleAsync(
                admin,
                WarehouseRoles.Administrator);

            EnsureSuccess(
                roleResult,
                "Przypisywanie roli Administrator");
        }

        // Zapewniam konto robocze dla developmentu.
        await EnsureWorkerAccountAsync(userManager);
    }

    private static async Task EnsureWorkerAccountAsync(
        UserManager<ApplicationUser> userManager)
    {
        const string workerEmail = "worker@warehouse.test";
        const string workerPassword = "Dalej1234!@#$";

        var worker = await userManager.FindByEmailAsync(workerEmail);

        if (worker is null)
        {
            worker = new ApplicationUser
            {
                UserName = workerEmail,
                Email = workerEmail,
                EmailConfirmed = true,
                FullName = "Warehouse Worker",
                IsActive = true,
                LockoutEnabled = true
            };

            var createResult = await userManager.CreateAsync(
                worker,
                workerPassword);

            EnsureSuccess(
                createResult,
                "Tworzenie konta worker");
        }
        else
        {
            if (!worker.IsActive)
            {
                worker.IsActive = true;
                var updateResult = await userManager.UpdateAsync(worker);
                EnsureSuccess(updateResult, "Aktywacja konta worker");
            }

            if (!await userManager.GetLockoutEnabledAsync(worker))
            {
                var lockoutResult = await userManager
                    .SetLockoutEnabledAsync(worker, true);

                EnsureSuccess(
                    lockoutResult,
                    "Wlaczenie blokowania worker");
            }

            var resetToken = await userManager
                .GeneratePasswordResetTokenAsync(worker);

            var resetResult = await userManager.ResetPasswordAsync(
                worker,
                resetToken,
                workerPassword);

            EnsureSuccess(resetResult, "Reset hasla worker");
        }

        // Czyszczę blokadę i przypisuję rolę operatora.
        var clearLockoutResult = await userManager
            .SetLockoutEndDateAsync(worker, null);

        EnsureSuccess(clearLockoutResult, "Czyszczenie blokady worker");

        var resetFailedCountResult = await userManager
            .ResetAccessFailedCountAsync(worker);

        EnsureSuccess(
            resetFailedCountResult,
            "Reset licznika blednych logowan worker");

        if (!await userManager.IsInRoleAsync(
            worker,
            WarehouseRoles.WarehouseWorker))
        {
            var addRoleResult = await userManager.AddToRoleAsync(
                worker,
                WarehouseRoles.WarehouseWorker);

            EnsureSuccess(addRoleResult, "Przypisywanie roli worker");
        }
    }

    private static void EnsureSuccess(
        IdentityResult result,
        string operation)
    {
        if (result.Succeeded)
            return;

        var errors = string.Join(
            "; ",
            result.Errors.Select(x => x.Description));

        throw new InvalidOperationException(
            $"{operation}: {errors}");
    }
}
