using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.UserAuditEvents;
using Warehouse.Application.Interfaces.Services;
using Warehouse.Infrastructure.Identity;

namespace Warehouse.Api.Controllers;

// Udostępniam raport audytu użytkowników wyłącznie administratorowi.
[ApiController]
[Route("api/reports/user-audit-events")]
[Authorize(Roles = WarehouseRoles.Administrator)]
public sealed class UserAuditReportsController
    : ControllerBase
{
    private readonly IUserAuditReportService
        _auditReportService;

    public UserAuditReportsController(
        IUserAuditReportService auditReportService)
    {
        _auditReportService = auditReportService;
    }

    // Zwracam stronę zdarzeń audytu według filtrów.
    [HttpGet]
    public async Task<ActionResult<
        PagedResult<UserAuditEventDto>>>
        GetPage(
            [FromQuery] UserAuditEventReportQuery query,
            CancellationToken cancellationToken)
    {
        var result =
            await _auditReportService.GetReportPageAsync(
                query,
                cancellationToken);

        return Ok(result);
    }
}
