
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Warehouse.Application.Interfaces.Repositories;
using Warehouse.Application.Interfaces.Services;
using Warehouse.Infrastructure.Persistence;
using Warehouse.Infrastructure.Repositories;
using Warehouse.Infrastructure.Services;
using Microsoft.AspNetCore.Identity;
using Warehouse.Infrastructure.Identity;


namespace Warehouse.Infrastructure;

// Rejestruję usługi aplikacji i repozytoria w kontenerze DI.
public static class DependencyInjection
{
    // Dodaję nowy wpis do zapisu.
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        string connectionString)
    {
        // Podpinam DbContext pod SQL Server.
        services.AddDbContext<WarehouseDbContext>(
            options => options.UseSqlServer(
                connectionString,
                sqlOptions =>
                {
                    // Włączam retry dla błędów przejściowych SQL.
                    sqlOptions.EnableRetryOnFailure(
                        maxRetryCount: 5,
                        maxRetryDelay: TimeSpan.FromSeconds(10),
                        errorNumbersToAdd: null);

                    // Ustawiam limit czasu wykonania poleceń SQL.
                    sqlOptions.CommandTimeout(30);
                }));

        // Ustawiam Identity i politykę logowania.
        services.AddIdentityCore<ApplicationUser>(options =>
        {
            // Ustawiam wymagania dla hasła.
            options.Password.RequiredLength = 12;
            options.Password.RequireDigit = true;
            options.Password.RequireLowercase = true;
            options.Password.RequireUppercase = true;
            options.Password.RequireNonAlphanumeric = true;

            // Wymuszam unikalny email użytkownika.
            options.User.RequireUniqueEmail = true;

            // Ustawiam blokadę konta po błędnych próbach.
            options.Lockout.DefaultLockoutTimeSpan =
                TimeSpan.FromMinutes(15);

            options.Lockout.MaxFailedAccessAttempts = 5;
        })
        .AddRoles<IdentityRole>()
        .AddEntityFrameworkStores<WarehouseDbContext>()
        .AddDefaultTokenProviders();

        // Rejestruję repozytoria warstwy infrastruktury.
        services.AddScoped<
            IProductCategoryRepository,
            ProductCategoryRepository>();

        services.AddScoped<
            IUnitOfMeasureRepository,
            UnitOfMeasureRepository>();

        services.AddScoped<
            IProductRepository,
            ProductRepository>();

        services.AddScoped<
            IProductBatchRepository,
            ProductBatchRepository>();

        services.AddScoped<
            ILogisticUnitRepository,
            LogisticUnitRepository>();

        services.AddScoped<
            ILogisticUnitItemRepository,
            LogisticUnitItemRepository>();

        services.AddScoped<
            IWarehouseRepository,
            WarehouseRepository>();

        services.AddScoped<
            IWarehouseZoneRepository,
            WarehouseZoneRepository>();

        services.AddScoped<
            IStorageLocationRepository,
            StorageLocationRepository>();

        services.AddScoped<
            IGoodsReceiptRepository,
            GoodsReceiptRepository>();

        services.AddScoped<
            IWarehouseOrderRepository,
            WarehouseOrderRepository>();

        services.AddScoped<
            IPickingRepository,
            PickingRepository>();

        services.AddScoped<
            IShipmentRepository,
            ShipmentRepository>();

        services.AddScoped<
            IStockPositionsRepository,
            StockPositionsRepository>();

        services.AddScoped<
            IStockAvailabilityRepository,
            StockAvailabilityRepository>();

        services.AddScoped<
            IUserSecurityAuditService,
            UserSecurityAuditService>();

        services.AddScoped<
            IUserAuditEventRepository,
            UserAuditEventRepository>();

        return services;
    }
}
