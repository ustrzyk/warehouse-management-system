
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.IdentityModel.Tokens;

using Warehouse.Api.Authentication;
using Warehouse.Api.ExceptionHandling;
using Warehouse.Application.Interfaces.Services;
using Warehouse.Application.Services;
using Warehouse.Infrastructure;
using Warehouse.Infrastructure.Identity;

var builder = WebApplication.CreateBuilder(args);

// Ogarniam kontrolery i OpenAPI.
builder.Services.AddControllers();
builder.Services.AddOpenApi();

// Odpalam globalną obsługę wyjątków.
builder.Services.AddExceptionHandler<BusinessExceptionHandler>();
builder.Services.AddProblemDetails();

// Biorę connection string do SQL Servera.
var connectionString =
    builder.Configuration.GetConnectionString("WarehouseDb")
    ?? throw new InvalidOperationException(
        "Connection string 'WarehouseDb' not found.");

builder.Services.AddInfrastructure(connectionString);

// Ustawiam podstawy pod JWT.
var jwtKey = builder.Configuration["Jwt:Key"]
    ?? throw new InvalidOperationException("Missing Jwt:Key.");

var jwtIssuer = builder.Configuration["Jwt:Issuer"]
    ?? throw new InvalidOperationException("Missing Jwt:Issuer.");

var jwtAudience = builder.Configuration["Jwt:Audience"]
    ?? throw new InvalidOperationException("Missing Jwt:Audience.");

// Odrzucam za krótki klucz, bo HMAC-SHA256 wymaga min. 32 bajtów.
if (Encoding.UTF8.GetByteCount(jwtKey) < 32)
{
    throw new InvalidOperationException(
        "JWT key must have at least 32 bytes.");
}

// Podpinam uwierzytelnianie JWT.
builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        // Wyłączam mapowanie claimów, żeby nazwy z tokenu zostały bez zmian.
        options.MapInboundClaims = false;

        // Sprawdzam wystawcę, odbiorcę, podpis i ważność tokenu.
        options.TokenValidationParameters =
            new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidIssuer = jwtIssuer,

                ValidateAudience = true,
                ValidAudience = jwtAudience,

                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(
                    Encoding.UTF8.GetBytes(jwtKey)),

                ValidateLifetime = true,
                RequireExpirationTime = true,
                ClockSkew = TimeSpan.FromSeconds(30),

                NameClaimType = ClaimTypes.Name,
                RoleClaimType = ClaimTypes.Role
            };

        // Po walidacji tokenu dodatkowo sprawdzam konto w bazie.
        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = async context =>
            {
                var userId = context.Principal?
                    .FindFirstValue(ClaimTypes.NameIdentifier);

                var userManager = context.HttpContext
                    .RequestServices
                    .GetRequiredService<UserManager<ApplicationUser>>();

                var user = string.IsNullOrEmpty(userId)
                    ? null
                    : await userManager.FindByIdAsync(userId);

                // Odrzucam token, gdy konto zostało usunięte lub wyłączone.
                if (user is null || !user.IsActive)
                {
                    context.Fail(
                        "Account inactive or no longer exists.");
                    return;
                }

                // Porównuję security stamp z tokenu z bazą, żeby unieważnić stare tokeny.
                var tokenStamp = context.Principal?
                    .FindFirstValue("security_stamp");

                var currentStamp =
                    await userManager.GetSecurityStampAsync(user);

                if (string.IsNullOrEmpty(tokenStamp) ||
                    !string.Equals(
                        tokenStamp,
                        currentStamp,
                        StringComparison.Ordinal))
                {
                    context.Fail(
                        "Token revoked. Please sign in again.");

                    return;
                }

                // Przekazuję flagę wymuszonej zmiany hasła do middleware.
                context.HttpContext.Items[
                    typeof(PasswordChangeRequiredMiddleware)] =
                        user.MustChangePassword;
            }
        };
    });

// Wymuszam logowanie jako domyślną opcję.
builder.Services.AddAuthorization(options =>
{
    options.FallbackPolicy =
        new AuthorizationPolicyBuilder()
            .RequireAuthenticatedUser()
            .Build();
});

// Dorzucam serwis do generowania tokenów JWT.
builder.Services.AddScoped<JwtTokenService>();

// Wrzucam rejestrację usług aplikacyjnych.
builder.Services.AddScoped<
    IProductCategoryService,
    ProductCategoryService>();

builder.Services.AddScoped<
    IUnitOfMeasureService,
    UnitOfMeasureService>();

builder.Services.AddScoped<
    IProductService,
    ProductService>();

builder.Services.AddScoped<
    IProductBatchService,
    ProductBatchService>();

builder.Services.AddScoped<
    ILogisticUnitService,
    LogisticUnitService>();

builder.Services.AddScoped<
    ILogisticUnitItemService,
    LogisticUnitItemService>();

builder.Services.AddScoped<
    IWarehouseService,
    WarehouseService>();

builder.Services.AddScoped<
    IWarehouseZoneService,
    WarehouseZoneService>();

builder.Services.AddScoped<
    IStorageLocationService,
    StorageLocationService>();

builder.Services.AddScoped<
    IGoodsReceiptService,
    GoodsReceiptService>();

builder.Services.AddScoped<
    IWarehouseOrderService,
    WarehouseOrderService>();

builder.Services.AddScoped<
    IPickingService,
    PickingService>();

builder.Services.AddScoped<
    IShipmentService,
    ShipmentService>();

builder.Services.AddScoped<
    IStockPositionsService,
    StockPositionsService>();

builder.Services.AddScoped<
    IStockAvailabilityService,
    StockAvailabilityService>();

builder.Services.AddScoped<
    IUserAuditReportService,
    UserAuditReportService>();

var app = builder.Build();

// Użytkownicy i role są odczytywani z istniejącej
// bazy SQL Server przez ASP.NET Core Identity.
// Nie uruchamiamy automatycznego tworzenia kont.

// Wpinam na początku obsługę przerwanych żądań, przed handlerem wyjątków.
app.UseMiddleware<RequestAbortedCancellationMiddleware>();

app.UseExceptionHandler();

// Wystawiam OpenAPI tylko na środowisku dev.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi().AllowAnonymous();
}

// Ustawiam pipeline HTTP.
app.UseHttpsRedirection();

app.UseAuthentication();

// Blokuję dostęp do API, dopóki użytkownik nie zmieni hasła tymczasowego.
app.UseMiddleware<PasswordChangeRequiredMiddleware>();

app.UseAuthorization();

app.MapControllers();

app.Run();
