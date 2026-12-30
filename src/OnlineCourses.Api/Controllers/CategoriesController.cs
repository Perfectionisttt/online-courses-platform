using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OnlineCourses.Application.Features.Categories;

namespace OnlineCourses.Api.Controllers;

public sealed record CategoryRequest(string Name, string? Description);

public sealed class CategoriesController : ApiControllerBase
{
    /// <summary>All categories with their course counts (public).</summary>
    [HttpGet]
    [AllowAnonymous]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(new GetCategoriesQuery(), cancellationToken));

    [HttpPost]
    [Authorize(Policy = "AdminOnly")]
    public async Task<IActionResult> Create(CategoryRequest request, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(
            new CreateCategoryCommand(request.Name, request.Description), cancellationToken),
            StatusCodes.Status201Created);

    [HttpPut("{id:guid}")]
    [Authorize(Policy = "AdminOnly")]
    public async Task<IActionResult> Update(Guid id, CategoryRequest request, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(
            new UpdateCategoryCommand(id, request.Name, request.Description), cancellationToken));

    /// <summary>409 while the category still has courses.</summary>
    [HttpDelete("{id:guid}")]
    [Authorize(Policy = "AdminOnly")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(new DeleteCategoryCommand(id), cancellationToken));
}
