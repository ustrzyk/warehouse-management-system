using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Warehouse.Application.Interfaces.Services;
using Warehouse.Domain.Entities;
using Warehouse.Infrastructure.Persistence;

namespace Warehouse.Infrastructure.Services;

// Obsługuję reguły biznesowe zdarzeń bezpieczeństwa.
public sealed class UserSecurityAuditService
    : IUserSecurityAuditService
{
    private readonly IServiceScopeFactory _scopeFactory;

    private readonly ILogger<UserSecurityAuditService>
        _logger;

    public UserSecurityAuditService(
        IServiceScopeFactory scopeFactory,
        ILogger<UserSecurityAuditService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    // Przetwarzam dane dotyczące zdarzeń bezpieczeństwa.
    public async Task RecordAsync(
        UserAuditEvent auditEvent)
    {
        try
        {
            await using var scope =
                _scopeFactory.CreateAsyncScope();

            var db = scope.ServiceProvider
                .GetRequiredService<WarehouseDbContext>();

            db.UserAuditEvents.Add(auditEvent);

            await db.SaveChangesAsync();
        }
        catch (Exception exception)
        {
            // Nie zapisuję treści żądania ani danych
            // uwierzytelniających w logach.
            _logger.LogError(
                "Security audit persistence failed. " +
                "EventType: {EventType}. ErrorType: {ErrorType}.",
                auditEvent.EventType,
                exception.GetType().Name);
        }
    }
}
