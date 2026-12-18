
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Warehouses;
using Warehouse.Application.Interfaces.Services;
using Warehouse.Infrastructure.Identity;

namespace Warehouse.Api.Controllers;

// Zarządzam magazynami: lista, szczegóły, tworzenie, edycja i dezaktywacja.
[ApiController]
[Route("api/warehouses")]
public class WarehousesController : ControllerBase
{
    private readonly IWarehouseService _service;

    public WarehousesController(
        IWarehouseService service)
    {
        _service = service;
    }

    // Zwracam stronę magazynów według filtrów.
    [HttpGet]
    public async Task<ActionResult<PagedResult<WarehouseDto>>> GetPage(
        [FromQuery] WarehouseListQuery query,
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
            // Odróżniam zerwane połączenie klienta (499) od innego anulowania (503).
            if (HttpContext.RequestAborted.IsCancellationRequested
                || cancellationToken.IsCancellationRequested)
            {
                return StatusCode(499);
            }

            return StatusCode(StatusCodes.Status503ServiceUnavailable);
        }
    }

    // Pobieram magazyn po ID.
    [HttpGet("{id:int}")]
    public async Task<ActionResult<WarehouseDto>> GetById(
        int id,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid warehouse ID.");

        var result = await _service.GetByIdAsync(
            id, cancellationToken);

        return result is null
            ? NotFound()
            : Ok(result);
    }

    // Tworzę nowy magazyn.
    [Authorize(Roles = WarehouseRoles.StructureEditors)]
    [HttpPost]
    public async Task<ActionResult<WarehouseDto>> Create(
        [FromBody] CreateWarehouseRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _service.CreateAsync(
            request, cancellationToken);

        return CreatedAtAction(
            nameof(GetById),
            new { id = result.Id },
            result);
    }

    // Aktualizuję dane magazynu.
    [Authorize(Roles = WarehouseRoles.StructureEditors)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<WarehouseDto>> Update(
        int id,
        [FromBody] UpdateWarehouseRequest request,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid warehouse ID.");

        var result = await _service.UpdateAsync(
            id, request, cancellationToken);

        return result is null
            ? NotFound()
            : Ok(result);
    }

    // Dezaktywuję magazyn zamiast go usuwać.
    [Authorize(Roles = WarehouseRoles.StructureEditors)]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(
        int id,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid warehouse ID.");

        var deactivated = await _service.DeactivateAsync(
            id, cancellationToken);

        return deactivated
            ? NoContent()
            : NotFound();
    }
}
