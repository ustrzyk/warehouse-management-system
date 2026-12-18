
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Warehouse.Application.DTOs.Common;
using Warehouse.Application.DTOs.ProductCategories;
using Warehouse.Application.Interfaces.Services;
using Warehouse.Infrastructure.Identity;

namespace Warehouse.Api.Controllers;

// Udostępniam CRUD kategorii produktów.
[ApiController]
[Route("api/product-categories")]
public class ProductCategoriesController : ControllerBase
{
    private readonly IProductCategoryService _service;

    public ProductCategoriesController(
        IProductCategoryService service)
    {
        _service = service;
    }

    // Zwracam stronę kategorii według filtrów.
    [HttpGet]
    public async Task<ActionResult<PagedResult<ProductCategoryDto>>>
        GetPage(
            [FromQuery] ProductCategoryListQuery query,
            CancellationToken cancellationToken)
    {
        var result = await _service.GetPageAsync(
            query, cancellationToken);

        return Ok(result);
    }

    // Pobieram kategorię po ID.
    [HttpGet("{id:int}")]
    public async Task<ActionResult<ProductCategoryDto>> GetById(
        int id,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid category ID.");

        var category = await _service.GetByIdAsync(
            id, cancellationToken);

        return category is null
            ? NotFound()
            : Ok(category);
    }

    // Tworzę nową kategorię.
    [Authorize(Roles = WarehouseRoles.CatalogEditors)]
    [HttpPost]
    public async Task<ActionResult<ProductCategoryDto>> Create(
        [FromBody] CreateProductCategoryRequest request,
        CancellationToken cancellationToken)
    {
        var category = await _service.CreateAsync(
            request, cancellationToken);

        return CreatedAtAction(
            nameof(GetById),
            new { id = category.Id },
            category);
    }

    // Zmieniam dane kategorii.
    [Authorize(Roles = WarehouseRoles.CatalogEditors)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<ProductCategoryDto>> Update(
        int id,
        [FromBody] UpdateProductCategoryRequest request,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid category ID.");

        var category = await _service.UpdateAsync(
            id, request, cancellationToken);

        return category is null
            ? NotFound()
            : Ok(category);
    }

    // Dezaktywuję kategorię zamiast ją kasować.
    [Authorize(Roles = WarehouseRoles.CatalogEditors)]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(
        int id,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
            return BadRequest("Invalid category ID.");

        var deactivated = await _service.DeactivateAsync(
            id, cancellationToken);

        return deactivated
            ? NoContent()
            : NotFound();
    }
}
