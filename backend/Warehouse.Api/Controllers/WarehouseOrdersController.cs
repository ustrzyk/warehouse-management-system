
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.WarehouseOrders;
using Warehouse.Application.Interfaces.Services;
using Warehouse.Infrastructure.Identity;

namespace Warehouse.Api.Controllers;

// Obsługuję zlecenia magazynowe: tworzenie, pozycje, zwolnienie i zakończenie.
[ApiController]
[Route("api/warehouse-orders")]
public class WarehouseOrdersController : ControllerBase
{
    private readonly IWarehouseOrderService _service;

    public WarehouseOrdersController(
        IWarehouseOrderService service)
    {
        _service = service;
    }

    // Zwracam stronę zleceń według filtrów z query.
    [HttpGet]
    public async Task<ActionResult<PagedResult<WarehouseOrderDto>>>
        GetPage(
            [FromQuery] WarehouseOrderListQuery query,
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
            // Klient przerwał żądanie -> 499, w innym przypadku traktuję to jako 503.
            if (HttpContext.RequestAborted.IsCancellationRequested
                || cancellationToken.IsCancellationRequested)
            {
                return StatusCode(499);
            }

            return StatusCode(StatusCodes.Status503ServiceUnavailable);
        }
    }

    // Pobieram zlecenie po ID.
    [HttpGet("{id:int}")]
    public async Task<ActionResult<WarehouseOrderDto>> GetById(
        int id,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid warehouse order ID.");

        var order = await _service.GetByIdAsync(
            id, cancellationToken);

        return order is null
            ? NotFound()
            : Ok(order);
    }

    // Zakładam nowe zlecenie magazynowe.
    [Authorize(Roles = WarehouseRoles.OrderManagers)]
    [HttpPost]
    public async Task<ActionResult<WarehouseOrderDto>> Create(
        [FromBody] CreateWarehouseOrderRequest request,
        CancellationToken cancellationToken)
    {
        var order = await _service.CreateAsync(
            request, cancellationToken);

        return CreatedAtAction(
            nameof(GetById),
            new { id = order.Id },
            order);
    }

    // Zwracam pozycje zlecenia.
    [HttpGet("{id:int}/items")]
    public async Task<ActionResult<
        IReadOnlyList<WarehouseOrderItemDto>>> GetItems(
        int id,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid warehouse order ID.");

        var items = await _service.GetItemsAsync(
            id, cancellationToken);

        return items is null
            ? NotFound()
            : Ok(items);
    }

    // Dodaję pozycję do zlecenia.
    [Authorize(Roles = WarehouseRoles.OrderManagers)]
    [HttpPost("{id:int}/items")]
    public async Task<ActionResult<WarehouseOrderItemDto>> AddItem(
        int id,
        [FromBody] AddWarehouseOrderItemRequest request,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid warehouse order ID.");

        var item = await _service.AddItemAsync(
            id, request, cancellationToken);

        return item is null
            ? NotFound()
            : StatusCode(StatusCodes.Status201Created, item);
    }

    // Zwalniam zlecenie do realizacji, żeby można było zacząć kompletację.
    [Authorize(Roles = WarehouseRoles.OrderManagers)]
    [HttpPost("{id:int}/release")]
    public async Task<ActionResult<WarehouseOrderDto>> Release(
        int id,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid warehouse order ID.");

        var order = await _service.ReleaseAsync(
            id, cancellationToken);

        return order is null
            ? NotFound()
            : Ok(order);
    }

    // Zamykam zlecenie po zakończeniu kompletacji.
    [Authorize(Roles = WarehouseRoles.LogisticsOperators)]
    [HttpPost("{id:int}/complete")]
    public async Task<ActionResult<WarehouseOrderDto>> Complete(
        int id,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid warehouse order ID.");

        var order = await _service.CompleteAsync(
            id, cancellationToken);

        return order is null
            ? NotFound()
            : Ok(order);
    }
}
