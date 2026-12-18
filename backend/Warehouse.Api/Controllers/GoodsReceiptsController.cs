
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.GoodsReceipts;
using Warehouse.Application.Interfaces.Services;
using Warehouse.Infrastructure.Identity;

namespace Warehouse.Api.Controllers;

// Udostępniam API przyjęć towaru: lista, tworzenie, pozycje i zatwierdzanie.
[ApiController]
[Route("api/goods-receipts")]
public class GoodsReceiptsController : ControllerBase
{
    private readonly IGoodsReceiptService _service;

    public GoodsReceiptsController(
        IGoodsReceiptService service)
    {
        _service = service;
    }

    // Zwracam stronę przyjęć według filtrów z query.
    [HttpGet]
    public async Task<ActionResult<PagedResult<GoodsReceiptDto>>>
        GetPage(
            [FromQuery] GoodsReceiptListQuery query,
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
            // Rozróżniam przerwanie przez klienta (499) od anulowania po stronie serwera (503).
            if (HttpContext.RequestAborted.IsCancellationRequested
                || cancellationToken.IsCancellationRequested)
            {
                return StatusCode(499);
            }

            return StatusCode(StatusCodes.Status503ServiceUnavailable);
        }
    }

    // Pobieram jedno przyjęcie po ID.
    [HttpGet("{id:int}")]
    public async Task<ActionResult<GoodsReceiptDto>> GetById(
        int id,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid goods receipt ID.");

        var receipt = await _service.GetByIdAsync(
            id, cancellationToken);

        return receipt is null
            ? NotFound()
            : Ok(receipt);
    }

    // Zakładam nowe przyjęcie; dostęp mają tylko operatorzy logistyki.
    [Authorize(Roles = WarehouseRoles.LogisticsOperators)]
    [HttpPost]
    public async Task<ActionResult<GoodsReceiptDto>> Create(
        [FromBody] CreateGoodsReceiptRequest request,
        CancellationToken cancellationToken)
    {
        var receipt = await _service.CreateAsync(
            request, cancellationToken);

        return CreatedAtAction(
            nameof(GetById),
            new { id = receipt.Id },
            receipt);
    }

    // Zwracam pozycje wskazanego przyjęcia.
    [HttpGet("{id:int}/items")]
    public async Task<ActionResult<
        IReadOnlyList<GoodsReceiptItemDto>>> GetItems(
        int id,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid goods receipt ID.");

        var items = await _service.GetItemsAsync(
            id, cancellationToken);

        return items is null
            ? NotFound()
            : Ok(items);
    }

    // Dodaję pozycję do przyjęcia.
    [Authorize(Roles = WarehouseRoles.LogisticsOperators)]
    [HttpPost("{id:int}/items")]
    public async Task<ActionResult<GoodsReceiptItemDto>> AddItem(
        int id,
        [FromBody] AddGoodsReceiptItemRequest request,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid goods receipt ID.");

        var item = await _service.AddItemAsync(
            id, request, cancellationToken);

        return item is null
            ? NotFound()
            : StatusCode(StatusCodes.Status201Created, item);
    }

    // Zatwierdzam przyjęcie w imieniu zalogowanego użytkownika.
    [Authorize(Roles = WarehouseRoles.LogisticsOperators)]
    [HttpPost("{id:int}/confirm")]
    public async Task<ActionResult<GoodsReceiptDto>> Confirm(
        int id,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid goods receipt ID.");

        var userId = User.FindFirstValue(
            ClaimTypes.NameIdentifier);

        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        var receipt = await _service.ConfirmAsync(
            id,
            userId,
            cancellationToken);

        return receipt is null
            ? NotFound()
            : Ok(receipt);
    }
}
