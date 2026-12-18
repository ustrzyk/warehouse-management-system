using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Warehouse.Application.DTOs.UserAuditEvents;
using Warehouse.Domain.Entities;
using Warehouse.Domain.Enums;
using Warehouse.Infrastructure.Persistence;
using Warehouse.Infrastructure.Repositories;

namespace Warehouse.Tests.Integration;

// Testuję raport audytu użytkowników (filtry, szukanie, stronicowanie) na SQL Serverze.
[Trait("Category", "SqlServer")]
public sealed class SqlServerUserAuditIntegrationTests
{
    private static readonly CancellationToken Cancellation =
        CancellationToken.None;

    // Sprawdzam, że bez filtrów zdarzenia wracają od najnowszego.
    [Fact]
    public async Task GetReportPage_NoFilters_ReturnsNewestFirst()
    {
        await RunWithTemporaryDatabaseAsync(async options =>
        {
            await using var context = new WarehouseDbContext(options);

            var now = new DateTime(2026, 12, 8, 12, 0, 0, DateTimeKind.Utc);

            context.UserAuditEvents.AddRange(
                NewEvent(1, UserAuditEventType.UserCreated, now.AddMinutes(-3)),
                NewEvent(2, UserAuditEventType.RoleChanged, now.AddMinutes(-2)),
                NewEvent(3, UserAuditEventType.PasswordReset, now.AddMinutes(-1)));

            await context.SaveChangesAsync(Cancellation);

            var repository = new UserAuditEventRepository(context);

            var (items, totalCount) = await repository.GetReportPageAsync(
                new UserAuditEventReportQuery
                {
                    Page = 1,
                    PageSize = 20
                },
                Cancellation);

            Assert.Equal(3, totalCount);
            Assert.Equal(3, items.Count);
            Assert.Equal(UserAuditEventType.PasswordReset, items[0].EventType);
            Assert.Equal(UserAuditEventType.RoleChanged, items[1].EventType);
            Assert.Equal(UserAuditEventType.UserCreated, items[2].EventType);
        });
    }

    // Sprawdzam, czy filtr po typie zdarzenia zwraca tylko nieudane logowania.
    [Fact]
    public async Task GetReportPage_FilterByEventType_ReturnsMatchingRows()
    {
        await RunWithTemporaryDatabaseAsync(async options =>
        {
            await using var context = new WarehouseDbContext(options);

            var now = DateTime.UtcNow;

            context.UserAuditEvents.AddRange(
                NewEvent(1, UserAuditEventType.LoginFailed, now.AddMinutes(-2)),
                NewEvent(2, UserAuditEventType.LoginFailed, now.AddMinutes(-1)),
                NewEvent(3, UserAuditEventType.LoginSucceeded, now));

            await context.SaveChangesAsync(Cancellation);

            var repository = new UserAuditEventRepository(context);

            var (items, totalCount) = await repository.GetReportPageAsync(
                new UserAuditEventReportQuery
                {
                    EventType = UserAuditEventType.LoginFailed,
                    Page = 1,
                    PageSize = 10
                },
                Cancellation);

            Assert.Equal(2, totalCount);
            Assert.Equal(2, items.Count);
            Assert.All(items, x =>
                Assert.Equal(UserAuditEventType.LoginFailed, x.EventType));
        });
    }

    // Upewniam się, że filtr po wykonawcy działa i przycina spacje wokół identyfikatora.
    [Fact]
    public async Task GetReportPage_FilterByPerformedByUserId_ReturnsMatchingRows()
    {
        await RunWithTemporaryDatabaseAsync(async options =>
        {
            await using var context = new WarehouseDbContext(options);

            var now = DateTime.UtcNow;

            context.UserAuditEvents.AddRange(
                NewEvent(1, UserAuditEventType.AccountUnlocked, now.AddMinutes(-2), performedByUserId: "admin-1"),
                NewEvent(2, UserAuditEventType.AccountUnlocked, now.AddMinutes(-1), performedByUserId: "admin-2"),
                NewEvent(3, UserAuditEventType.SessionsRevoked, now, performedByUserId: "admin-1"));

            await context.SaveChangesAsync(Cancellation);

            var repository = new UserAuditEventRepository(context);

            var (items, totalCount) = await repository.GetReportPageAsync(
                new UserAuditEventReportQuery
                {
                    PerformedByUserId = " admin-1 ",
                    Page = 1,
                    PageSize = 10
                },
                Cancellation);

            Assert.Equal(2, totalCount);
            Assert.Equal(2, items.Count);
            Assert.All(items, x => Assert.Equal("admin-1", x.PerformedByUserId));
        });
    }

    // Sprawdzam filtrowanie po użytkowniku, którego dotyczyło zdarzenie.
    [Fact]
    public async Task GetReportPage_FilterByTargetUserId_ReturnsMatchingRows()
    {
        await RunWithTemporaryDatabaseAsync(async options =>
        {
            await using var context = new WarehouseDbContext(options);

            var now = DateTime.UtcNow;

            context.UserAuditEvents.AddRange(
                NewEvent(1, UserAuditEventType.AccountActivated, now.AddMinutes(-2), targetUserId: "worker-1"),
                NewEvent(2, UserAuditEventType.AccountDeactivated, now.AddMinutes(-1), targetUserId: "worker-2"),
                NewEvent(3, UserAuditEventType.PasswordReset, now, targetUserId: "worker-1"));

            await context.SaveChangesAsync(Cancellation);

            var repository = new UserAuditEventRepository(context);

            var (items, totalCount) = await repository.GetReportPageAsync(
                new UserAuditEventReportQuery
                {
                    TargetUserId = "worker-1",
                    Page = 1,
                    PageSize = 10
                },
                Cancellation);

            Assert.Equal(2, totalCount);
            Assert.Equal(2, items.Count);
            Assert.All(items, x => Assert.Equal("worker-1", x.TargetUserId));
        });
    }

    // Weryfikuję, że wyszukiwarka łapie frazę w notatce bez względu na wielkość liter.
    [Fact]
    public async Task GetReportPage_Search_FindsRowsByEmailAndNote()
    {
        await RunWithTemporaryDatabaseAsync(async options =>
        {
            await using var context = new WarehouseDbContext(options);

            var now = DateTime.UtcNow;

            context.UserAuditEvents.AddRange(
                NewEvent(1, UserAuditEventType.PasswordReset, now.AddMinutes(-2), targetUserEmail: "worker-a@example.test", note: "Temporary password assigned."),
                NewEvent(2, UserAuditEventType.RoleChanged, now.AddMinutes(-1), targetUserEmail: "worker-b@example.test", note: "Role changed."),
                NewEvent(3, UserAuditEventType.LoginFailed, now, targetUserEmail: "worker-c@example.test", note: "Invalid credentials."));

            await context.SaveChangesAsync(Cancellation);

            var repository = new UserAuditEventRepository(context);

            var (items, totalCount) = await repository.GetReportPageAsync(
                new UserAuditEventReportQuery
                {
                    Search = "temporary",
                    Page = 1,
                    PageSize = 10
                },
                Cancellation);

            Assert.Equal(1, totalCount);
            var item = Assert.Single(items);
            Assert.Equal(UserAuditEventType.PasswordReset, item.EventType);
            Assert.Equal("worker-a@example.test", item.TargetUserEmail);
        });
    }

    // Sprawdzam zakres dat: "od" włącznie, "do" już bez zdarzenia z dokładnie tą chwilą.
    [Fact]
    public async Task GetReportPage_DateRange_UsesInclusiveFromAndExclusiveTo()
    {
        await RunWithTemporaryDatabaseAsync(async options =>
        {
            await using var context = new WarehouseDbContext(options);

            var from = new DateTimeOffset(2026, 12, 1, 0, 0, 0, TimeSpan.Zero);
            var to = new DateTimeOffset(2026, 12, 8, 0, 0, 0, TimeSpan.Zero);

            context.UserAuditEvents.AddRange(
                NewEvent(1, UserAuditEventType.LoginFailed, from.UtcDateTime),
                NewEvent(2, UserAuditEventType.LoginFailed, to.UtcDateTime.AddMinutes(-1)),
                NewEvent(3, UserAuditEventType.LoginFailed, to.UtcDateTime));

            await context.SaveChangesAsync(Cancellation);

            var repository = new UserAuditEventRepository(context);

            var (items, totalCount) = await repository.GetReportPageAsync(
                new UserAuditEventReportQuery
                {
                    FromUtc = from,
                    ToUtc = to,
                    Page = 1,
                    PageSize = 10
                },
                Cancellation);

            Assert.Equal(2, totalCount);
            Assert.Equal(2, items.Count);
            Assert.DoesNotContain(items, x => x.OccurredAtUtc == to.UtcDateTime);
        });
    }

    // Sprawdzam, że druga strona po 2 rekordy zwraca właściwy wycinek i pełny licznik.
    [Fact]
    public async Task GetReportPage_Pagination_ReturnsRequestedSlice()
    {
        await RunWithTemporaryDatabaseAsync(async options =>
        {
            await using var context = new WarehouseDbContext(options);

            var now = DateTime.UtcNow;

            context.UserAuditEvents.AddRange(
                NewEvent(1, UserAuditEventType.UserCreated, now.AddMinutes(-5)),
                NewEvent(2, UserAuditEventType.RoleChanged, now.AddMinutes(-4)),
                NewEvent(3, UserAuditEventType.AccountActivated, now.AddMinutes(-3)),
                NewEvent(4, UserAuditEventType.AccountDeactivated, now.AddMinutes(-2)),
                NewEvent(5, UserAuditEventType.PasswordReset, now.AddMinutes(-1)),
                NewEvent(6, UserAuditEventType.AccountUnlocked, now));

            await context.SaveChangesAsync(Cancellation);

            var repository = new UserAuditEventRepository(context);

            var (items, totalCount) = await repository.GetReportPageAsync(
                new UserAuditEventReportQuery
                {
                    Page = 2,
                    PageSize = 2
                },
                Cancellation);

            Assert.Equal(6, totalCount);
            Assert.Equal(2, items.Count);
            Assert.Equal(UserAuditEventType.AccountDeactivated, items[0].EventType);
            Assert.Equal(UserAuditEventType.AccountActivated, items[1].EventType);
        });
    }

    // Upewniam się, że data odczytana z bazy zawsze ma rodzaj UTC.
    [Fact]
    public async Task GetReportPage_NormalizesOccurredAtUtcKind()
    {
        await RunWithTemporaryDatabaseAsync(async options =>
        {
            await using var context = new WarehouseDbContext(options);

            var unspecified = DateTime.SpecifyKind(
                new DateTime(2026, 12, 8, 10, 0, 0),
                DateTimeKind.Unspecified);

            context.UserAuditEvents.Add(
                NewEvent(1, UserAuditEventType.SessionsRevoked, unspecified));

            await context.SaveChangesAsync(Cancellation);

            var repository = new UserAuditEventRepository(context);

            var (items, _) = await repository.GetReportPageAsync(
                new UserAuditEventReportQuery
                {
                    Page = 1,
                    PageSize = 10
                },
                Cancellation);

            var item = Assert.Single(items);
            Assert.Equal(DateTimeKind.Utc, item.OccurredAtUtc.Kind);
        });
    }

    // Buduję zdarzenie audytu z sensownymi domyślnymi wartościami.
    private static UserAuditEvent NewEvent(
        long sequence,
        UserAuditEventType eventType,
        DateTime occurredAtUtc,
        string performedByUserId = "admin-1",
        string? performedByEmail = "admin@example.test",
        string targetUserId = "worker-1",
        string targetUserEmail = "worker@example.test",
        string targetUserFullName = "Test Worker",
        string? note = "Integration test event")
    {
        return new UserAuditEvent
        {
            EventType = eventType,
            OccurredAtUtc = occurredAtUtc,
            PerformedByUserId = performedByUserId,
            PerformedByEmail = performedByEmail,
            TargetUserId = targetUserId,
            TargetUserEmail = targetUserEmail,
            TargetUserFullName = targetUserFullName,
            PreviousValue = null,
            NewValue = sequence.ToString(),
            Note = note
        };
    }

    // Tworzę osobną bazę na LocalDB dla każdego testu i usuwam ją po zakończeniu.
    private static async Task RunWithTemporaryDatabaseAsync(
        Func<DbContextOptions<WarehouseDbContext>, Task> test)
    {
        var databaseName =
            "WarehouseIntegration_" + Guid.NewGuid().ToString("N");

        var connectionString = new SqlConnectionStringBuilder
        {
            DataSource = @"(localdb)\MSSQLLocalDB",
            InitialCatalog = databaseName,
            IntegratedSecurity = true,
            TrustServerCertificate = true,
            ConnectTimeout = 30
        }.ConnectionString;

        var options = new DbContextOptionsBuilder<WarehouseDbContext>()
            .UseSqlServer(connectionString)
            .Options;

        var migrationCompleted = false;

        try
        {
            await using (var setup = new WarehouseDbContext(options))
            {
                await setup.Database.MigrateAsync();
                migrationCompleted = true;
            }

            await test(options);
        }
        finally
        {
            // Sprzątam tylko bazę, którą faktycznie udało się zmigrować.
            if (migrationCompleted)
            {
                await using var cleanup =
                    new WarehouseDbContext(options);

                await cleanup.Database.EnsureDeletedAsync();
            }
        }
    }
}
