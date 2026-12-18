
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Shipments;
using Warehouse.Application.Interfaces.Services;
using Warehouse.Infrastructure.Identity;

namespace Warehouse.Api.Controllers;

// Obsługuję wysyłki: podgląd, tworzenie i wydanie z magazynu.
[ApiController]
[Route("api/shipments")]
public class ShipmentsController : ControllerBase
{
    private readonly IShipmentService _service;

    public ShipmentsController(IShipmentService service)
    {
        _service = service;
    }

    // Zwracam stronicowaną listę wysyłek.
    [HttpGet]
    public async Task<ActionResult<PagedResult<ShipmentDto>>>
        GetPage(
            [FromQuery] ShipmentListQuery query,
            CancellationToken cancellationToken)
    {
        var result = await _service.GetPageAsync(
            query, cancellationToken);

        return Ok(result);
    }

    // Pobieram wysyłkę po ID.
    [HttpGet("{id:int}")]
    public async Task<ActionResult<ShipmentDto>> GetById(
        int id,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid shipment ID.");

        var shipment = await _service.GetByIdAsync(
            id, cancellationToken);

        return shipment is null
            ? NotFound()
            : Ok(shipment);
    }

    // Szukam wysyłki powiązanej ze zleceniem magazynowym.
    [HttpGet("by-order/{orderId:int}")]
    public async Task<ActionResult<ShipmentDto>> GetByOrderId(
        int orderId,
        CancellationToken cancellationToken)
    {
        if (orderId <= 0)
            return BadRequest("Invalid warehouse order ID.");

        var shipment = await _service.GetByOrderIdAsync(
            orderId, cancellationToken);

        return shipment is null
            ? NotFound()
            : Ok(shipment);
    }

    // Tworzę wysyłkę; uprawnienia mają tylko admin i kierownik.
    [Authorize(
        Roles = WarehouseRoles.Administrator + "," +
                WarehouseRoles.Manager)]
    [HttpPost]
    public async Task<ActionResult<ShipmentDto>> Create(
        [FromBody] CreateShipmentRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.FindFirstValue(
            ClaimTypes.NameIdentifier);

        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        var shipment = await _service.CreateAsync(
            request,
            userId,
            cancellationToken);

        return CreatedAtAction(
            nameof(GetById),
            new { id = shipment.Id },
            shipment);
    }

    // Oznaczam wysyłkę jako wydaną i zapisuję, kto to zrobił.
    [Authorize(
        Roles = WarehouseRoles.Administrator + "," +
                WarehouseRoles.Manager)]
    [HttpPost("{id:int}/dispatch")]
    public async Task<ActionResult<ShipmentDto>> Dispatch(
        int id,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid shipment ID.");

        var userId = User.FindFirstValue(
            ClaimTypes.NameIdentifier);

        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        var shipment = await _service.DispatchAsync(
            id,
            userId,
            cancellationToken);

        return shipment is null
            ? NotFound()
            : Ok(shipment);
    }
}
