
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Stock;
using Warehouse.Application.Interfaces.Services;

namespace Warehouse.Api.Controllers;

// Udostępniam podgląd dostępności towaru na magazynie.
[ApiController]
[Authorize]
[Route("api/stock/availability")]
public class StockAvailabilityController : ControllerBase
{
    private readonly IStockAvailabilityService _service;

    public StockAvailabilityController(
        IStockAvailabilityService service)
    {
        _service = service;
    }

    // Zwracam stronę dostępności; anulowanie mapuję na 499 lub 503.
    [HttpGet]
    public async Task<ActionResult<
        PagedResult<StockAvailabilityDto>>> GetPage(
        [FromQuery] StockAvailabilityQuery query,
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
            if (HttpContext.RequestAborted.IsCancellationRequested
                || cancellationToken.IsCancellationRequested)
            {
                return StatusCode(499);
            }

            return StatusCode(StatusCodes.Status503ServiceUnavailable);
        }
    }
}
