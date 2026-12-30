using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OnlineCourses.Application.Features.Enrollments;

namespace OnlineCourses.Api.Controllers;

[Authorize(Policy = "StudentOnly")]
public sealed class EnrollmentsController : ApiControllerBase
{
    /// <summary>Enroll in a published course (direct, no payment step).</summary>
    [HttpPost("{courseId:guid}")]
    public async Task<IActionResult> Enroll(Guid courseId, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(new EnrollCommand(courseId), cancellationToken),
            StatusCodes.Status201Created);

    /// <summary>My enrollments with progress.</summary>
    [HttpGet("my")]
    public async Task<IActionResult> GetMine(CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(new GetMyEnrollmentsQuery(), cancellationToken));

    /// <summary>My enrollment in one course + completed lesson ids (404 if not enrolled).</summary>
    [HttpGet("my/{courseId:guid}")]
    public async Task<IActionResult> GetMineByCourse(Guid courseId, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(new GetMyEnrollmentQuery(courseId), cancellationToken));

    /// <summary>Mark a lesson complete; certificate auto-issued at 100%.</summary>
    [HttpPost("my/{courseId:guid}/lessons/{lessonId:guid}/complete")]
    public async Task<IActionResult> CompleteLesson(
        Guid courseId, Guid lessonId, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(
            new CompleteLessonCommand(courseId, lessonId), cancellationToken));

    [HttpPost("my/{courseId:guid}/lessons/{lessonId:guid}/incomplete")]
    public async Task<IActionResult> IncompleteLesson(
        Guid courseId, Guid lessonId, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(
            new IncompleteLessonCommand(courseId, lessonId), cancellationToken));
}
