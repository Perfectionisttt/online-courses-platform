using OnlineCourses.Domain.Common;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace OnlineCourses.Api.Controllers;

/// <summary>
/// Thin-controller base: sends requests through MediatR and maps the
/// Result pattern to HTTP status codes in exactly one place.
/// </summary>
[ApiController]
[Route("api/[controller]")]
public abstract class ApiControllerBase : ControllerBase
{
    private ISender? _mediator;
    protected ISender Mediator =>
        _mediator ??= HttpContext.RequestServices.GetRequiredService<ISender>();

    protected IActionResult HandleResult(Result result) =>
        result.IsSuccess ? NoContent() : Problem(result.Error);

    protected IActionResult HandleResult<T>(Result<T> result, int successStatusCode = StatusCodes.Status200OK) =>
        result.IsSuccess
            ? StatusCode(successStatusCode, result.Value)
            : Problem(result.Error);

    private IActionResult Problem(Error error)
    {
        var status = error.Code switch
        {
            "NotFound" => StatusCodes.Status404NotFound,
            "Conflict" => StatusCodes.Status409Conflict,
            "Validation" => StatusCodes.Status400BadRequest,
            "Unauthorized" => StatusCodes.Status401Unauthorized,
            "Forbidden" => StatusCodes.Status403Forbidden,
            _ => StatusCodes.Status400BadRequest
        };

        return StatusCode(status, new ProblemDetails
        {
            Status = status,
            Title = error.Code,
            Detail = error.Message,
            Instance = HttpContext.Request.Path
        });
    }
}
