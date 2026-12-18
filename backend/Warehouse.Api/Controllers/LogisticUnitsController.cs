
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.LogisticUnits;
using Warehouse.Application.DTOs.LogisticUnitMovements;
using Warehouse.Application.DTOs.LogisticUnitEvents;
using Warehouse.Application.Exceptions;
using Warehouse.Application.Interfaces.Services;
using Warehouse.Infrastructure.Identity;

namespace Warehouse.Api.Controllers;

// Zarządzam jednostkami logistycznymi: tworzenie, odkładanie, przesunięcia i historia.
[ApiController]
[Route("api/logistic-units")]
public class LogisticUnitsController : ControllerBase
{
    private readonly ILogisticUnitService _service;

    public LogisticUnitsController(
        ILogisticUnitService service)
    {
        _service = service;
    }

    // Zwracam stronicowaną listę jednostek.
    [HttpGet]
    public async Task<ActionResult<PagedResult<LogisticUnitDto>>> GetPage(
        [FromQuery] LogisticUnitListQuery query,
        CancellationToken cancellationToken)
    {
        var result = await _service.GetPageAsync(
            query, cancellationToken);

        return Ok(result);
    }

    // Pobieram jednostkę po ID.
    [HttpGet("{id:int}")]
    public async Task<ActionResult<LogisticUnitDto>> GetById(
        int id,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid logistic unit ID.");

        var unit = await _service.GetByIdAsync(
            id, cancellationToken);

        return unit is null
            ? NotFound()
            : Ok(unit);
    }

    // Tworzę nową jednostkę i zapisuję, kto ją założył.
    [Authorize(Roles = WarehouseRoles.LogisticsOperators)]
    [HttpPost]
    public async Task<ActionResult<LogisticUnitDto>> Create(
        [FromBody] CreateLogisticUnitRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        var unit = await _service.CreateAsync(
            request, userId, cancellationToken);

        return CreatedAtAction(
            nameof(GetById),
            new { id = unit.Id },
            unit);
    }

    // Odkładam jednostkę na lokalizację magazynową.
    [Authorize(Roles = WarehouseRoles.LogisticsOperators)]
    [HttpPost("{id:int}/store")]
    public async Task<ActionResult<LogisticUnitDto>> Store(
        int id,
        [FromBody] StoreLogisticUnitRequest request,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid logistic unit ID.");

        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        // Odrzucenie odłożenia to oczekiwany wynik biznesowy, dlatego
        // obsługuję je tutaj. Wyjątek przechwycony dopiero przez MVC
        // zatrzymuje debugger Visual Studio jako "user-unhandled".
        try
        {
            var unit = await _service.StoreAsync(
                id, request, userId, cancellationToken);

            return unit is null
                ? NotFound()
                : Ok(unit);
        }
        catch (InvalidLogisticUnitException exception)
        {
            return Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "Invalid request",
                detail: exception.Message,
                instance: HttpContext.Request.Path.Value);
        }
        catch (ConcurrentLogisticUnitModificationException exception)
        {
            // Zwracam 409, gdy ktoś inny zmienił jednostkę w tym samym czasie.
            return Problem(
                statusCode: StatusCodes.Status409Conflict,
                title: "Conflict",
                detail: exception.Message,
                instance: HttpContext.Request.Path.Value);
        }
    }

    // Przenoszę jednostkę na inną lokalizację i zwracam utworzony ruch.
    [Authorize(Roles = WarehouseRoles.LogisticsOperators)]
    [HttpPost("{id:int}/move")]
    public async Task<ActionResult<LogisticUnitMovementDto>> Move(
        int id,
        [FromBody] MoveLogisticUnitRequest request,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid logistic unit ID.");

        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        var movement = await _service.MoveAsync(
            id, request, userId, cancellationToken);

        if (movement is null)
            return NotFound();

        return CreatedAtAction(
            nameof(GetMovementById),
            new
            {
                id,
                movementId = movement.Id
            },
            movement);
    }

    // Zwracam historię przesunięć jednostki.
    [HttpGet("{id:int}/movements")]
    public async Task<ActionResult<
        PagedResult<LogisticUnitMovementDto>>> GetMovements(
        int id,
        [FromQuery] LogisticUnitMovementListQuery query,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid logistic unit ID.");

        var result = await _service.GetMovementsPageAsync(
            id, query, cancellationToken);

        return result is null
            ? NotFound()
            : Ok(result);
    }

    // Pobieram konkretny ruch jednostki.
    [HttpGet("{id:int}/movements/{movementId:int}")]
    public async Task<ActionResult<LogisticUnitMovementDto>>
        GetMovementById(
            int id,
            int movementId,
            CancellationToken cancellationToken)
    {
        if (id <= 0 || movementId <= 0)
            return BadRequest("Invalid ID.");

        var result = await _service.GetMovementByIdAsync(
            id, movementId, cancellationToken);

        return result is null
            ? NotFound()
            : Ok(result);
    }

    // Udostępniam dziennik zdarzeń jednostki tylko adminowi i kierownikowi.
    [Authorize(
        Roles = WarehouseRoles.Administrator + "," +
                WarehouseRoles.Manager)]
    [HttpGet("{id:int}/events")]
    public async Task<ActionResult<
        PagedResult<LogisticUnitEventDto>>> GetEvents(
        int id,
        [FromQuery] LogisticUnitEventListQuery query,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid logistic unit ID.");

        // Nie odpytuję bazy, jeśli klient już zerwał połączenie.
        if (cancellationToken.IsCancellationRequested)
            return StatusCode(StatusCodes.Status499ClientClosedRequest);

        try
        {
            var result = await _service.GetEventsPageAsync(
                id,
                query,
                cancellationToken);

            return result is null
                ? NotFound()
                : Ok(result);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            return StatusCode(StatusCodes.Status499ClientClosedRequest);
        }
    }
}
