
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.ProductBatches;
using Warehouse.Application.Interfaces.Services;
using Warehouse.Infrastructure.Identity;

namespace Warehouse.Api.Controllers;

// Udostępniam CRUD partii produktów.
[ApiController]
[Route("api/product-batches")]
public class ProductBatchesController : ControllerBase
{
    private readonly IProductBatchService _service;

    public ProductBatchesController(
        IProductBatchService service)
    {
        _service = service;
    }

    // Zwracam stronicowaną listę partii.
    [HttpGet]
    public async Task<ActionResult<PagedResult<ProductBatchDto>>>
        GetPage(
            [FromQuery] ProductBatchListQuery query,
            CancellationToken cancellationToken)
    {
        var result = await _service.GetPageAsync(
            query, cancellationToken);

        return Ok(result);
    }

    // Pobieram partię po ID.
    [HttpGet("{id:int}")]
    public async Task<ActionResult<ProductBatchDto>> GetById(
        int id,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid batch ID.");

        var batch = await _service.GetByIdAsync(
            id, cancellationToken);

        return batch is null
            ? NotFound()
            : Ok(batch);
    }

    // Dodaję nową partię; dostęp tylko dla edytorów katalogu.
    [Authorize(Roles = WarehouseRoles.CatalogEditors)]
    [HttpPost]
    public async Task<ActionResult<ProductBatchDto>> Create(
        [FromBody] CreateProductBatchRequest request,
        CancellationToken cancellationToken)
    {
        var batch = await _service.CreateAsync(
            request, cancellationToken);

        return CreatedAtAction(
            nameof(GetById),
            new { id = batch.Id },
            batch);
    }

    // Aktualizuję dane partii.
    [Authorize(Roles = WarehouseRoles.CatalogEditors)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<ProductBatchDto>> Update(
        int id,
        [FromBody] UpdateProductBatchRequest request,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid batch ID.");

        var batch = await _service.UpdateAsync(
            id, request, cancellationToken);

        return batch is null
            ? NotFound()
            : Ok(batch);
    }

    // Nie usuwam partii fizycznie, tylko ją dezaktywuję.
    [Authorize(Roles = WarehouseRoles.CatalogEditors)]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(
        int id,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid batch ID.");

        var deactivated = await _service.DeactivateAsync(
            id, cancellationToken);

        return deactivated
            ? NoContent()
            : NotFound();
    }
}
