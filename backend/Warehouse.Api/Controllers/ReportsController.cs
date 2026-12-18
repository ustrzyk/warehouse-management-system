using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Picking;
using Warehouse.Application.DTOs.LogisticUnitMovements;
using Warehouse.Application.DTOs.LogisticUnitEvents;
using Warehouse.Application.Interfaces.Services;
using Warehouse.Infrastructure.Identity;

namespace Warehouse.Api.Controllers;

// Zbieram w jednym miejscu raporty kompletacji i ruchów jednostek logistycznych.
[ApiController]
[Authorize]
[Route("api/reports")]
public sealed class ReportsController : ControllerBase
{
    private readonly IPickingService _pickingService;

    private readonly ILogisticUnitService
        _logisticUnitService;

    public ReportsController(
        IPickingService pickingService,
        ILogisticUnitService logisticUnitService)
    {
        _pickingService = pickingService;

        _logisticUnitService = logisticUnitService;
    }

    // Zwracam raport operacji kompletacji dla każdego zalogowanego.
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

    // Pokazuję wydajność pracowników kompletacji tylko osobom zarządzającym zleceniami.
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

    // Zwracam raport przesunięć jednostek logistycznych.
    [Authorize(Roles = WarehouseRoles.LogisticsOperators)]
    [HttpGet("logistic-unit-movements")]
    public async Task<ActionResult<
        PagedResult<LogisticUnitMovementReportItemDto>>>
        GetLogisticUnitMovements(
            [FromQuery] LogisticUnitMovementReportQuery query,
            CancellationToken cancellationToken)
    {
        var result =
            await _logisticUnitService
                .GetMovementReportPageAsync(
                    query,
                    cancellationToken);

        return Ok(result);
    }

    // Zwracam raport zdarzeń jednostek; przerwane zapytanie mapuję na 499 albo 503.
    [Authorize(Roles = WarehouseRoles.OrderManagers)]
    [HttpGet("logistic-unit-events")]
    public async Task<ActionResult<
        PagedResult<LogisticUnitEventDto>>>
        GetLogisticUnitEvents(
            [FromQuery] LogisticUnitEventReportQuery query,
            CancellationToken cancellationToken)
    {
        try
        {
            var result =
                await _logisticUnitService
                    .GetEventReportPageAsync(
                        query,
                        cancellationToken);

            return Ok(result);
        }
        catch (OperationCanceledException)
        {
            if (HttpContext.RequestAborted.IsCancellationRequested
                || cancellationToken.IsCancellationRequested)
            {
                return StatusCode(499);
            }

            return StatusCode(StatusCodes.Status503ServiceUnavailable);
        }
    }
}
