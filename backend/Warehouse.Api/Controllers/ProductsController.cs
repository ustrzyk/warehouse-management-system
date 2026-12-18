
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.Products;
using Warehouse.Application.Interfaces.Services;
using Warehouse.Infrastructure.Identity;

namespace Warehouse.Api.Controllers;

// Udostępniam CRUD kartoteki produktów.
[ApiController]
[Route("api/products")]
public class ProductsController : ControllerBase
{
    private readonly IProductService _service;

    public ProductsController(IProductService service)
    {
        _service = service;
    }

    // Zwracam stronę produktów według filtrów z query.
    [HttpGet]
    public async Task<ActionResult<PagedResult<ProductDto>>> GetPage(
        [FromQuery] ProductListQuery query,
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
            // Zwracam 499, gdy klient przerwał żądanie, a 503 przy innym anulowaniu.
            if (HttpContext.RequestAborted.IsCancellationRequested
                || cancellationToken.IsCancellationRequested)
            {
                return StatusCode(499);
            }

            return StatusCode(StatusCodes.Status503ServiceUnavailable);
        }
    }

    // Pobieram produkt po ID.
    [HttpGet("{id:int}")]
    public async Task<ActionResult<ProductDto>> GetById(
        int id,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid product ID.");

        var product = await _service.GetByIdAsync(
            id, cancellationToken);

        return product is null
            ? NotFound()
            : Ok(product);
    }

    // Dodaję produkt do kartoteki.
    [Authorize(Roles = WarehouseRoles.CatalogEditors)]
    [HttpPost]
    public async Task<ActionResult<ProductDto>> Create(
        [FromBody] CreateProductRequest request,
        CancellationToken cancellationToken)
    {
        var product = await _service.CreateAsync(
            request, cancellationToken);

        return CreatedAtAction(
            nameof(GetById),
            new { id = product.Id },
            product);
    }

    // Aktualizuję dane produktu.
    [Authorize(Roles = WarehouseRoles.CatalogEditors)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<ProductDto>> Update(
        int id,
        [FromBody] UpdateProductRequest request,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid product ID.");

        var product = await _service.UpdateAsync(
            id, request, cancellationToken);

        return product is null
            ? NotFound()
            : Ok(product);
    }

    // Wyłączam produkt (soft delete), żeby nie gubić historii.
    [Authorize(Roles = WarehouseRoles.CatalogEditors)]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(
        int id,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid product ID.");

        var deactivated = await _service.DeactivateAsync(
            id, cancellationToken);

        return deactivated
            ? NoContent()
            : NotFound();
    }
}
