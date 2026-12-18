
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Warehouse.Application.DTOs.LogisticUnits;
using Warehouse.Application.DTOs.LogisticUnitMovements;
using Warehouse.Application.Exceptions;
using Warehouse.Domain.Entities;
using Warehouse.Domain.Enums;
using Warehouse.Infrastructure.Persistence;
using Warehouse.Infrastructure.Repositories;
using Xunit;

namespace Warehouse.Tests.Integration;

// Testuję repozytorium palet (zapis, unikalność, RowVersion, raport ruchów) na SQL Serverze.
[Trait("Category", "SqlServer")]
public class SqlServerLogisticUnitRepositoryTests
{
    private static readonly CancellationToken Cancellation =
        CancellationToken.None;

    // Sprawdzam raport przemieszczeń palety: filtry, sortowanie i stronicowanie.
    [Fact]
    public async Task MovementReport_FiltersAndReturnsHistory()
    {
        await RunWithTemporaryDatabaseAsync(async options =>
        {
            await using var context =
                new WarehouseDbContext(options);

            var warehouse =
                new global::Warehouse.Domain.Entities.Warehouse
                {
                    Code = "WH-MOVE",
                    Name = "Movement test warehouse",
                    IsActive = true
                };

            var zone = new WarehouseZone
            {
                Warehouse = warehouse,
                Code = "ZONE-A",
                Name = "Test zone",
                IsActive = true
            };

            var from = new StorageLocation
            {
                WarehouseZone = zone,
                Code = "A-01",
                IsActive = true
            };

            var to = new StorageLocation
            {
                WarehouseZone = zone,
                Code = "A-02",
                IsActive = true
            };

            var unit = new LogisticUnit
            {
                Code = "LE-REPORT-001",
                Status = LogisticUnitStatus.Stored,
                StorageLocation = to,
                CreatedAtUtc = DateTime.UtcNow
            };

            context.AddRange(
                warehouse,
                zone,
                from,
                to,
                unit);

            await context.SaveChangesAsync(Cancellation);

            // Przygotowuję trzy ruchy co godzinę, żeby sprawdzić zakres dat i sortowanie.
            var now = new DateTime(
                2026, 12, 3,
                12, 0, 0,
                DateTimeKind.Utc);

            var first = new LogisticUnitMovement
            {
                LogisticUnitId = unit.Id,
                FromStorageLocationId = from.Id,
                FromLocationCode = from.Code,
                ToStorageLocationId = to.Id,
                ToLocationCode = to.Code,
                MovedAtUtc = now.AddHours(-2),
                Note = "Pierwsze przemieszczenie"
            };

            var second = new LogisticUnitMovement
            {
                LogisticUnitId = unit.Id,
                FromStorageLocationId = to.Id,
                FromLocationCode = to.Code,
                ToStorageLocationId = from.Id,
                ToLocationCode = from.Code,
                MovedAtUtc = now.AddHours(-1),
                Note = "Drugie przemieszczenie"
            };

            var third = new LogisticUnitMovement
            {
                LogisticUnitId = unit.Id,
                FromStorageLocationId = from.Id,
                FromLocationCode = from.Code,
                ToStorageLocationId = to.Id,
                ToLocationCode = to.Code,
                MovedAtUtc = now,
                Note = "Trzecie przemieszczenie"
            };

            context.LogisticUnitMovements.AddRange(
                first,
                second,
                third);

            await context.SaveChangesAsync(Cancellation);

            var repository =
                new LogisticUnitRepository(context);

            // Granica „do” jest wyłączna, więc trzeci ruch odpada i zostają dwa.
            var query =
                new LogisticUnitMovementReportQuery
                {
                    WarehouseId = warehouse.Id,
                    LogisticUnitId = unit.Id,
                    Search = "LE-REPORT",
                    FromUtc = new DateTimeOffset(
                        now.AddHours(-2)),
                    ToUtc = new DateTimeOffset(now),
                    Page = 1,
                    PageSize = 1
                };

            var result =
                await repository.GetMovementReportPageAsync(
                    query,
                    Cancellation);

            Assert.Equal(2, result.TotalCount);

            var movement = Assert.Single(result.Items);

            Assert.Equal(second.Id, movement.Id);
            Assert.Equal("LE-REPORT-001", movement.LogisticUnitCode);
            Assert.Equal("WH-MOVE", movement.WarehouseCode);
            Assert.Equal("ZONE-A", movement.FromZoneCode);
            Assert.Equal("A-02", movement.FromLocationCode);
            Assert.Equal("A-01", movement.ToLocationCode);
            Assert.Equal(DateTimeKind.Utc, movement.MovedAtUtc.Kind);

            query.Page = 2;

            var secondPage =
                await repository.GetMovementReportPageAsync(
                    query,
                    Cancellation);

            Assert.Equal(2, secondPage.TotalCount);

            Assert.Equal(
                first.Id,
                Assert.Single(secondPage.Items).Id);

            // Na koniec filtruję po nieistniejącej palecie i oczekuję pustego wyniku.
            query.LogisticUnitId = unit.Id + 1;
            query.Page = 1;

            var empty =
                await repository.GetMovementReportPageAsync(
                    query,
                    Cancellation);

            Assert.Equal(0, empty.TotalCount);
            Assert.Empty(empty.Items);
        });
    }

    // Test 1: real database insert and read.

    [Fact]
    public async Task Add_ValidPallet_PersistsAndCanBeRead()
    {
        await RunWithTemporaryDatabaseAsync(async options =>
        {
            var code = NewCode();

            int savedId;

            await using (var context =
                new WarehouseDbContext(options))
            {
                var repository =
                    new LogisticUnitRepository(context);

                var unit = NewUnit(code);

                await repository.AddAsync(unit, Cancellation);
                await repository.SaveChangesAsync(Cancellation);

                savedId = unit.Id;

                Assert.True(savedId > 0);
                Assert.NotEmpty(unit.RowVersion);
            }

            // New DbContext = read data from actual SQL Server.

            await using (var context =
                new WarehouseDbContext(options))
            {
                var repository =
                    new LogisticUnitRepository(context);

                var saved = await repository.GetByIdAsync(
                    savedId, Cancellation);

                Assert.NotNull(saved);
                Assert.Equal(code, saved!.Code);
                Assert.Equal(LogisticUnitStatus.Created, saved.Status);
                Assert.Null(saved.StorageLocationId);
                Assert.NotEmpty(saved.RowVersion);

                Assert.True(
                    await repository.CodeExistsAsync(
                        code, Cancellation));
            }
        });
    }

    // Test 2: SQL Server unique index prevents duplicate LE.

    [Fact]
    public async Task Add_DuplicatePalletCode_ThrowsConflict()
    {
        await RunWithTemporaryDatabaseAsync(async options =>
        {
            var code = NewCode();

            await using (var firstContext =
                new WarehouseDbContext(options))
            {
                var firstRepository =
                    new LogisticUnitRepository(firstContext);

                await firstRepository.AddAsync(
                    NewUnit(code), Cancellation);

                await firstRepository.SaveChangesAsync(Cancellation);
            }

            await using (var secondContext =
                new WarehouseDbContext(options))
            {
                var secondRepository =
                    new LogisticUnitRepository(secondContext);

                await secondRepository.AddAsync(
                    NewUnit(code), Cancellation);

                await Assert.ThrowsAsync<
                    DuplicateLogisticUnitCodeException>(
                    () => secondRepository.SaveChangesAsync(
                        Cancellation));
            }
        });
    }

    // Test 3: RowVersion prevents a lost update.

    [Fact]
    public async Task Update_StaleRowVersion_ThrowsConcurrencyException()
    {
        await RunWithTemporaryDatabaseAsync(async options =>
        {
            int unitId;

            await using (var setupContext =
                new WarehouseDbContext(options))
            {
                var repository =
                    new LogisticUnitRepository(setupContext);

                var unit = NewUnit(NewCode());

                await repository.AddAsync(unit, Cancellation);
                await repository.SaveChangesAsync(Cancellation);

                unitId = unit.Id;
            }

            await using var contextA =
                new WarehouseDbContext(options);

            await using var contextB =
                new WarehouseDbContext(options);

            var repositoryA =
                new LogisticUnitRepository(contextA);

            var repositoryB =
                new LogisticUnitRepository(contextB);

            var unitA = await repositoryA.GetTrackedByIdAsync(
                unitId, Cancellation);

            var unitB = await repositoryB.GetTrackedByIdAsync(
                unitId, Cancellation);

            Assert.NotNull(unitA);
            Assert.NotNull(unitB);

            var originalVersion = unitA!.RowVersion.ToArray();

            // First operation successfully updates the pallet.
            unitA.Revision++;

            await repositoryA.SaveChangesAsync(Cancellation);

            Assert.False(
                originalVersion.SequenceEqual(unitA.RowVersion));

            // Second operation still has the old RowVersion.
            unitB!.Revision++;

            await Assert.ThrowsAsync<
                ConcurrentLogisticUnitModificationException>(
                () => repositoryB.SaveChangesAsync(Cancellation));

            await using var verificationContext =
                new WarehouseDbContext(options);

            var verificationRepository =
                new LogisticUnitRepository(verificationContext);

            var actual = await verificationRepository.GetByIdAsync(
                unitId, Cancellation);

            Assert.NotNull(actual);
            Assert.Equal(1, actual!.Revision);
        });
    }

    // Test 4: SQL filtering, sorting and pagination.

    [Fact]
    public async Task GetPage_FiltersOrdersAndCountsPallets()
    {
        await RunWithTemporaryDatabaseAsync(async options =>
        {
            var prefix = "IT-" +
                Guid.NewGuid().ToString("N")[..12] + "-";

            await using (var setupContext =
                new WarehouseDbContext(options))
            {
                var repository =
                    new LogisticUnitRepository(setupContext);

                foreach (var suffix in new[] { "C", "A", "B" })
                {
                    await repository.AddAsync(
                        NewUnit(prefix + suffix),
                        Cancellation);
                }

                await repository.AddAsync(
                    NewUnit(NewCode()), Cancellation);

                await repository.SaveChangesAsync(Cancellation);
            }

            await using var queryContext =
                new WarehouseDbContext(options);

            var queryRepository =
                new LogisticUnitRepository(queryContext);

            var firstPage = await queryRepository.GetPageAsync(
                new LogisticUnitListQuery
                {
                    Search = prefix,
                    Page = 1,
                    PageSize = 2
                },
                Cancellation);

            Assert.Equal(3, firstPage.TotalCount);
            Assert.Equal(2, firstPage.Items.Count);
            Assert.Equal(prefix + "A", firstPage.Items[0].Code);
            Assert.Equal(prefix + "B", firstPage.Items[1].Code);

            var secondPage = await queryRepository.GetPageAsync(
                new LogisticUnitListQuery
                {
                    Search = prefix,
                    Page = 2,
                    PageSize = 2
                },
                Cancellation);

            Assert.Equal(3, secondPage.TotalCount);
            Assert.Single(secondPage.Items);
            Assert.Equal(prefix + "C", secondPage.Items[0].Code);
        });
    }

    // ---------- Helpers ----------

    // Buduję nową paletę w statusie Created, bez lokalizacji.
    private static LogisticUnit NewUnit(string code)
    {
        return new LogisticUnit
        {
            Code = code,
            Status = LogisticUnitStatus.Created,
            CreatedAtUtc = DateTime.UtcNow,
            Revision = 0
        };
    }

    // Generuję unikalny kod palety, żeby testy nie kolidowały ze sobą.
    private static string NewCode()
    {
        return "LE-IT-" + Guid.NewGuid().ToString("N");
    }

    // Odpalam test na świeżej bazie LocalDB z migracjami i sprzątam ją w finally.
    private static async Task RunWithTemporaryDatabaseAsync(
        Func<DbContextOptions<WarehouseDbContext>, Task> test)
    {
        // A new random database is created for EACH test.
        // Never use the application's WarehouseDb database.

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
            await using (var setup =
                new WarehouseDbContext(options))
            {
                // Apply the real application's EF Core migrations.
                await setup.Database.MigrateAsync();

                migrationCompleted = true;
            }

            await test(options);
        }
        finally
        {
            if (migrationCompleted)
            {
                // Delete only the temporary database
                // generated by this specific test.

                await using var cleanup =
                    new WarehouseDbContext(options);

                await cleanup.Database.EnsureDeletedAsync();
            }
        }
    }
}
