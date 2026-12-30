using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OnlineCourses.Application.Features.Admin;

namespace OnlineCourses.Api.Controllers;

[Authorize(Policy = "AdminOnly")]
public sealed class AdminController : ApiControllerBase
{
    /// <summary>Platform totals for the admin dashboard.</summary>
    [HttpGet("stats")]
    public async Task<IActionResult> Stats(CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(new GetAdminStatsQuery(), cancellationToken));
}
