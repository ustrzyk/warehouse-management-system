using Microsoft.EntityFrameworkCore;
using Warehouse.Application.DTOs.UserAuditEvents;
using Warehouse.Application.Interfaces.Repositories;
using Warehouse.Infrastructure.Persistence;

namespace Warehouse.Infrastructure.Repositories;

// Pobieram i zapisuję dane zdarzeń audytu użytkowników.
public sealed class UserAuditEventRepository
    : IUserAuditEventRepository
{
    private readonly WarehouseDbContext _context;

    public UserAuditEventRepository(
        WarehouseDbContext context)
    {
        _context = context;
    }

    // Pobieram raport.
    public async Task<(
        IReadOnlyList<UserAuditEventDto> Items,
        int TotalCount)>
        GetReportPageAsync(
            UserAuditEventReportQuery query,
            CancellationToken cancellationToken)
    {
        var events = _context.UserAuditEvents
            .AsNoTracking()
            .AsQueryable();

        // Filtrowanie po rodzaju zdarzenia.
        if (query.EventType.HasValue)
        {
            var eventType = query.EventType.Value;

            events = events.Where(
                x => x.EventType == eventType);
        }

        // Filtrowanie po wykonawcy operacji.
        if (!string.IsNullOrWhiteSpace(
            query.PerformedByUserId))
        {
            var actorId =
                query.PerformedByUserId.Trim();

            events = events.Where(
                x => x.PerformedByUserId == actorId);
        }

        // Filtrowanie po użytkowniku docelowym.
        if (!string.IsNullOrWhiteSpace(
            query.TargetUserId))
        {
            var targetId =
                query.TargetUserId.Trim();

            events = events.Where(
                x => x.TargetUserId == targetId);
        }

        // Początek zakresu dat jest włącznie.
        if (query.FromUtc.HasValue)
        {
            var fromUtc =
                query.FromUtc.Value.UtcDateTime;

            events = events.Where(
                x => x.OccurredAtUtc >= fromUtc);
        }

        // Koniec zakresu dat jest wyłącznie.
        if (query.ToUtc.HasValue)
        {
            var toUtc =
                query.ToUtc.Value.UtcDateTime;

            events = events.Where(
                x => x.OccurredAtUtc < toUtc);
        }

        // Wyszukiwanie tekstowe.
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var search = query.Search.Trim();

            events = events.Where(x =>
                x.TargetUserId.Contains(search) ||

                x.TargetUserEmail.Contains(search) ||

                x.TargetUserFullName.Contains(search) ||

                x.PerformedByUserId.Contains(search) ||

                (x.PerformedByEmail != null &&
                 x.PerformedByEmail.Contains(search)) ||

                (x.PreviousValue != null &&
                 x.PreviousValue.Contains(search)) ||

                (x.NewValue != null &&
                 x.NewValue.Contains(search)) ||

                (x.Note != null &&
                 x.Note.Contains(search)));
        }

        // Liczę wszystkie pasujące zdarzenia
        // przed zastosowaniem paginacji.
        var totalCount = await events.CountAsync(
            cancellationToken);

        var offset =
            (query.Page - 1) * query.PageSize;

        var rows = await events
            .OrderByDescending(x => x.OccurredAtUtc)
            .ThenByDescending(x => x.Id)
            .Skip(offset)
            .Take(query.PageSize)
            .Select(x => new UserAuditEventDto(
                x.Id,
                x.EventType,
                x.OccurredAtUtc,
                x.PerformedByUserId,
                x.PerformedByEmail,
                x.TargetUserId,
                x.TargetUserEmail,
                x.TargetUserFullName,
                x.PreviousValue,
                x.NewValue,
                x.Note))
            .ToListAsync(cancellationToken);

        // SQL Server datetime2 nie przechowuje
        // informacji o strefie czasowej.
        var items = rows.Select(x => x with
        {
            OccurredAtUtc = DateTime.SpecifyKind(
                x.OccurredAtUtc,
                DateTimeKind.Utc)
        }).ToArray();

        return (items, totalCount);
    }
}
