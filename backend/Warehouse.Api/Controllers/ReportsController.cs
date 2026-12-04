using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Picking;
using Warehouse.Application.Interfaces.Services;
using Warehouse.Infrastructure.Identity;

namespace Warehouse.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/reports")]
public sealed class ReportsController : ControllerBase
{
    private readonly IPickingService _pickingService;

    public ReportsController(
        IPickingService pickingService)
    {
        _pickingService = pickingService;
    }

    [HttpGet("picking-operations")]
    public async Task<
        ActionResult<PagedResult<PickingReportItemDto>>>
        GetPickingOperations(
            [FromQuery] PickingReportQuery query,
            CancellationToken cancellationToken)
    {
        var result =
            await _pickingService.GetReportPageAsync(
                query,
                cancellationToken);

        return Ok(result);
    }

    [Authorize(Roles = WarehouseRoles.OrderManagers)]
    [HttpGet("picking-workers")]
    public async Task<
        ActionResult<PagedResult<PickingWorkerReportItemDto>>>
        GetPickingWorkers(
            [FromQuery] PickingWorkerReportQuery query,
            CancellationToken cancellationToken)
    {
        var result =
            await _pickingService.GetWorkerReportPageAsync(
                query,
                cancellationToken);

        return Ok(result);
    }
}
