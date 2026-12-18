
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.WarehouseZones;
using Warehouse.Application.Interfaces.Services;
using Warehouse.Infrastructure.Identity;

namespace Warehouse.Api.Controllers;

// Zarządzam strefami w obrębie magazynów.
[ApiController]
[Route("api/warehouse-zones")]
public class WarehouseZonesController : ControllerBase
{
    private readonly IWarehouseZoneService _service;

    public WarehouseZonesController(
        IWarehouseZoneService service)
    {
        _service = service;
    }

    // Zwracam stronę stref według filtrów.
    [HttpGet]
    public async Task<ActionResult<PagedResult<WarehouseZoneDto>>>
        GetPage(
            [FromQuery] WarehouseZoneListQuery query,
            CancellationToken cancellationToken)
    {
        try
        {
            var result = await _service.GetPageAsync(
                query, cancellationToken);

            return Ok(result);
        }
        catch (OperationCanceledException)
        {
            // Na przerwane żądanie odpowiadam 499, na pozostałe anulowania 503.
            if (HttpContext.RequestAborted.IsCancellationRequested
                || cancellationToken.IsCancellationRequested)
            {
                return StatusCode(499);
            }

            return StatusCode(StatusCodes.Status503ServiceUnavailable);
        }
    }

    // Pobieram strefę po ID.
    [HttpGet("{id:int}")]
    public async Task<ActionResult<WarehouseZoneDto>> GetById(
        int id,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid zone ID.");

        var zone = await _service.GetByIdAsync(
            id, cancellationToken);

        return zone is null
            ? NotFound()
            : Ok(zone);
    }

    // Dodaję nową strefę do magazynu.
    [Authorize(Roles = WarehouseRoles.StructureEditors)]
    [HttpPost]
    public async Task<ActionResult<WarehouseZoneDto>> Create(
        [FromBody] CreateWarehouseZoneRequest request,
        CancellationToken cancellationToken)
    {
        var zone = await _service.CreateAsync(
            request, cancellationToken);

        return CreatedAtAction(
            nameof(GetById),
            new { id = zone.Id },
            zone);
    }

    // Aktualizuję dane strefy.
    [Authorize(Roles = WarehouseRoles.StructureEditors)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<WarehouseZoneDto>> Update(
        int id,
        [FromBody] UpdateWarehouseZoneRequest request,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid zone ID.");

        var zone = await _service.UpdateAsync(
            id, request, cancellationToken);

        return zone is null
            ? NotFound()
            : Ok(zone);
    }

    // Dezaktywuję strefę.
    [Authorize(Roles = WarehouseRoles.StructureEditors)]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(
        int id,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid zone ID.");

        var deactivated = await _service.DeactivateAsync(
            id, cancellationToken);

        return deactivated
            ? NoContent()
            : NotFound();
    }
}
