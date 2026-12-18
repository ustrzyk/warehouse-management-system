using Moq;
using Warehouse.Application.DTOs.UserAuditEvents;
using Warehouse.Application.Interfaces.Repositories;
using Warehouse.Application.Services;
using Warehouse.Domain.Enums;

namespace Warehouse.Tests;

// Testuję serwis raportu audytu użytkowników na zamockowanym repozytorium.
public sealed class UserAuditReportServiceTests
{
    private readonly Mock<IUserAuditEventRepository>
        _repository = new();

    private readonly UserAuditReportService _service;

    public UserAuditReportServiceTests()
    {
        _service = new UserAuditReportService(
            _repository.Object);
    }

    // Sprawdzam, czy przy braku zdarzeń dostaję pustą stronę z poprawnym stronicowaniem.
    [Fact]
    public async Task GetReportPage_ReturnsEmptyResult()
    {
        var query = new UserAuditEventReportQuery
        {
            Page = 1,
            PageSize = 20
        };

        _repository
            .Setup(x => x.GetReportPageAsync(
                query,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((
                (IReadOnlyList<UserAuditEventDto>)
                    Array.Empty<UserAuditEventDto>(),
                0));

        var result =
            await _service.GetReportPageAsync(
                query,
                CancellationToken.None);

        Assert.Empty(result.Items);
        Assert.Equal(0, result.TotalCount);
        Assert.Equal(1, result.Page);
        Assert.Equal(20, result.PageSize);
    }

    // Sprawdzam, czy serwis przepisuje pozycje i łączną liczbę z repozytorium bez zmian.
    [Fact]
    public async Task GetReportPage_PreservesItemsAndTotalCount()
    {
        var query = new UserAuditEventReportQuery
        {
            Page = 2,
            PageSize = 10
        };

        IReadOnlyList<UserAuditEventDto> items =
            new[]
            {
                new UserAuditEventDto(
                    1,
                    UserAuditEventType.PasswordReset,
                    DateTime.UtcNow,
                    "admin-1",
                    "admin@example.test",
                    "worker-1",
                    "worker@example.test",
                    "Test Worker",
                    null,
                    null,
                    "Temporary password assigned.")
            };

        _repository
            .Setup(x => x.GetReportPageAsync(
                query,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((items, 25));

        var result =
            await _service.GetReportPageAsync(
                query,
                CancellationToken.None);

        Assert.Single(result.Items);
        Assert.Equal(25, result.TotalCount);
        Assert.Equal(2, result.Page);
        Assert.Equal(10, result.PageSize);

        Assert.Equal(
            UserAuditEventType.PasswordReset,
            result.Items[0].EventType);
    }

    // Sprawdzam, czy wszystkie filtry i token anulowania trafiają do repozytorium 1:1.
    [Fact]
    public async Task GetReportPage_ForwardsFiltersAndToken()
    {
        using var cancellationSource =
            new CancellationTokenSource();

        var cancellationToken =
            cancellationSource.Token;

        var query = new UserAuditEventReportQuery
        {
            Page = 1,
            PageSize = 50,

            EventType =
                UserAuditEventType.LoginFailed,

            TargetUserId = "worker-1",

            PerformedByUserId = "admin-1",

            Search = "worker",

            FromUtc = new DateTimeOffset(
                2026, 12, 1, 0, 0, 0,
                TimeSpan.Zero),

            ToUtc = new DateTimeOffset(
                2026, 12, 8, 0, 0, 0,
                TimeSpan.Zero)
        };

        _repository
            .Setup(x => x.GetReportPageAsync(
                query,
                cancellationToken))
            .ReturnsAsync((
                (IReadOnlyList<UserAuditEventDto>)
                    Array.Empty<UserAuditEventDto>(),
                0));

        await _service.GetReportPageAsync(
            query,
            cancellationToken);

        _repository.Verify(
            x => x.GetReportPageAsync(
                query,
                cancellationToken),
            Times.Once);
    }
}
