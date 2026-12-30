using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OnlineCourses.Application.Features.Certificates;

namespace OnlineCourses.Api.Controllers;

public sealed class CertificatesController : ApiControllerBase
{
    /// <summary>My certificates.</summary>
    [HttpGet("my")]
    [Authorize]
    public async Task<IActionResult> GetMine(CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(new GetMyCertificatesQuery(), cancellationToken));

    /// <summary>Public verification by certificate code (e.g. OC-AB12CD34).</summary>
    [HttpGet("verify/{code}")]
    [AllowAnonymous]
    public async Task<IActionResult> Verify(string code, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(new VerifyCertificateQuery(code), cancellationToken));
}
