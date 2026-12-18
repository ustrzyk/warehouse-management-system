using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Warehouse.Application.Exceptions;
using Warehouse.Application.Services;
using Warehouse.Domain.Entities;
using Warehouse.Domain.Enums;
using Warehouse.Infrastructure.Persistence;
using Warehouse.Infrastructure.Repositories;
using WarehouseEntity = Warehouse.Domain.Entities.Warehouse;

namespace Warehouse.Tests.Integration;

// Testuję współbieżne zwalnianie zleceń magazynowych na prawdziwym SQL Serverze.
[Trait("Category", "SqlServer")]
public class SqlServerWarehouseReleaseConcurrencyTests
{
    // Sprawdzam, że przy stanie 100 z dwóch zleceń po 80 zwolni się tylko jedno.
    [Fact]
    public async Task TwoOrdersOf80_WithStock100_OnlyOneIsReleased()
    {
        await WithDatabaseAsync(async options =>
        {
            int firstId;
            int secondId;

            // Przygotowuję magazyn, paletę ze 100 sztukami i dwa zlecenia po 80.
            await using (var setup = new WarehouseDbContext(options))
            {
                var warehouse = new WarehouseEntity
                {
                    Code = "WH-CONC",
                    Name = "Concurrency Warehouse",
                    IsActive = true
                };

                var location = new StorageLocation
                {
                    Code = "A-01",
                    IsActive = true,
                    WarehouseZone = new WarehouseZone
                    {
                        Code = "ZONE-A",
                        Name = "Zone A",
                        IsActive = true,
                        Warehouse = warehouse
                    }
                };

                var product = new Product
                {
                    Code = "ART-CONC",
                    Name = "Test Product",
                    IsActive = true,
                    ProductCategory = new ProductCategory
                    {
                        Code = "CAT-CONC",
                        Name = "Test Category",
                        IsActive = true
                    },
                    UnitOfMeasure = new UnitOfMeasure
                    {
                        Code = "PCS-CONC",
                        Name = "Pieces",
                        Symbol = "pcs",
                        IsActive = true
                    }
                };

                var pallet = new LogisticUnit
                {
                    Code = "LE-CONC",
                    Status = LogisticUnitStatus.Stored,
                    StorageLocation = location,
                    Items =
                    [
                        new LogisticUnitItem
                        {
                            Product = product,
                            Quantity = 100m
                        }
                    ]
                };

                WarehouseOrder NewOrder(string number) => new()
                {
                    Number = number,
                    Warehouse = warehouse,
                    Status = WarehouseOrderStatus.Draft,
                    Items =
                    [
                        new WarehouseOrderItem
                        {
                            Product = product,
                            QuantityRequested = 80m
                        }
                    ]
                };

                var first = NewOrder("ORD-CONC-A");
                var second = NewOrder("ORD-CONC-B");

                setup.LogisticUnits.Add(pallet);
                setup.WarehouseOrders.AddRange(first, second);

                await setup.SaveChangesAsync();

                firstId = first.Id;
                secondId = second.Id;
            }

            // Każde zwolnienie idzie na osobnym kontekście, jak dwa niezależne żądania.
            async Task<bool> TryReleaseAsync(int id)
            {
                await using var context =
                    new WarehouseDbContext(options);

                var service = new WarehouseOrderService(
                    new WarehouseOrderRepository(context));

                try
                {
                    var result = await service.ReleaseAsync(
                        id, CancellationToken.None);

                    return result?.Status == "Released";
                }
                catch (InsufficientWarehouseStockException)
                {
                    return false;
                }
            }

            // Odpalam oba zwolnienia równolegle.
            var results = await Task.WhenAll(
                TryReleaseAsync(firstId),
                TryReleaseAsync(secondId));

            Assert.Single(results, x => x);

            // Weryfikuję w bazie: jedno Released, drugie zostaje w Draft.
            await using var verification =
                new WarehouseDbContext(options);

            var statuses = await verification.WarehouseOrders
                .AsNoTracking()
                .Where(x => x.Id == firstId || x.Id == secondId)
                .Select(x => x.Status)
                .ToListAsync();

            Assert.Equal(1, statuses.Count(x =>
                x == WarehouseOrderStatus.Released));

            Assert.Equal(1, statuses.Count(x =>
                x == WarehouseOrderStatus.Draft));
        });
    }

    // Upewniam się, że po przejściowym błędzie operacja pod blokadą ponawia się od zera.
    [Fact]
    public async Task ReleaseLock_TransientFailure_RetriesFromCommittedState()
    {
        await WithDatabaseAsync(async options =>
        {
            await using var context = new WarehouseDbContext(options);
            var order = new WarehouseOrder
            {
                Number = "ORD-RETRY",
                Warehouse = new WarehouseEntity
                {
                    Code = "WH-RETRY",
                    Name = "Retry Warehouse"
                },
                Status = WarehouseOrderStatus.Draft
            };
            context.WarehouseOrders.Add(order);
            await context.SaveChangesAsync();

            var repository = new WarehouseOrderRepository(context);
            var attempts = 0;

            await repository.ExecuteWithWarehouseReleaseLockAsync(
                order.WarehouseId,
                async ct =>
                {
                    var current = await context.WarehouseOrders
                        .SingleAsync(x => x.Id == order.Id, ct);
                    Assert.Equal(WarehouseOrderStatus.Draft, current.Status);

                    current.Status = WarehouseOrderStatus.Released;
                    await context.SaveChangesAsync(ct);

                    // Symuluję timeout przy pierwszej próbie, żeby wymusić retry.
                    if (++attempts == 1)
                        throw new TimeoutException();

                    return current.Id;
                },
                CancellationToken.None);

            Assert.Equal(2, attempts);
            var saved = await context.WarehouseOrders.AsNoTracking()
                .SingleAsync(x => x.Id == order.Id);
            Assert.Equal(WarehouseOrderStatus.Released, saved.Status);
        });
    }

    // Sprawdzam, że druga operacja na tym samym magazynie czeka, aż pierwsza zwolni blokadę.
    [Fact]
    public async Task Lock_SecondOperationWaitsForFirst()
    {
        await WithDatabaseAsync(async options =>
        {
            await using var contextA =
                new WarehouseDbContext(options);

            await using var contextB =
                new WarehouseDbContext(options);

            var repositoryA = new WarehouseOrderRepository(contextA);
            var repositoryB = new WarehouseOrderRepository(contextB);

            // Sygnały do sterowania kolejnością wejścia w sekcję pod blokadą.
            var firstEntered = new TaskCompletionSource<bool>(
                TaskCreationOptions.RunContinuationsAsynchronously);

            var releaseFirst = new TaskCompletionSource<bool>(
                TaskCreationOptions.RunContinuationsAsynchronously);

            var secondEntered = new TaskCompletionSource<bool>(
                TaskCreationOptions.RunContinuationsAsynchronously);

            var firstTask =
                repositoryA.ExecuteWithWarehouseReleaseLockAsync(
                    1,
                    async ct =>
                    {
                        firstEntered.TrySetResult(true);
                        await releaseFirst.Task.WaitAsync(ct);
                        return true;
                    },
                    CancellationToken.None);

            await firstEntered.Task.WaitAsync(
                TimeSpan.FromSeconds(15));

            var secondTask =
                repositoryB.ExecuteWithWarehouseReleaseLockAsync(
                    1,
                    ct =>
                    {
                        secondEntered.TrySetResult(true);
                        return Task.FromResult(true);
                    },
                    CancellationToken.None);

            try
            {
                await Task.Delay(300);

                // Druga transakcja nadal czeka.
                Assert.False(secondEntered.Task.IsCompleted);
            }
            finally
            {
                // Zwalniamy pierwszą blokadę.
                releaseFirst.TrySetResult(true);
            }

            await Task.WhenAll(firstTask, secondTask)
                .WaitAsync(TimeSpan.FromSeconds(15));

            Assert.True(secondEntered.Task.IsCompleted);
        });
    }

    // Tworzę tymczasową bazę na LocalDB, migruję ją, odpalam test i na koniec usuwam.
    private static async Task WithDatabaseAsync(
        Func<DbContextOptions<WarehouseDbContext>, Task> test)
    {
        var name = "WarehouseLockTest_" +
                   Guid.NewGuid().ToString("N");

        var connectionString = new SqlConnectionStringBuilder
        {
            DataSource = @"(localdb)\MSSQLLocalDB",
            InitialCatalog = name,
            IntegratedSecurity = true,
            TrustServerCertificate = true,
            ConnectTimeout = 30
        }.ConnectionString;

        var options = new DbContextOptionsBuilder<WarehouseDbContext>()
            .UseSqlServer(connectionString, sql => sql.EnableRetryOnFailure())
            .Options;

        var migrated = false;

        try
        {
            await using (var setup =
                new WarehouseDbContext(options))
            {
                await setup.Database.MigrateAsync();
                migrated = true;
            }

            await test(options);
        }
        finally
        {
            // Sprzątam bazę tylko wtedy, gdy udało się ją utworzyć.
            if (migrated)
            {
                await using var cleanup =
                    new WarehouseDbContext(options);

                await cleanup.Database.EnsureDeletedAsync();
            }
        }
    }
}
