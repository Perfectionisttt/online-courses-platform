using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OnlineCourses.Application.Features.Courses;
using OnlineCourses.Application.Features.Reviews;

namespace OnlineCourses.Api.Controllers;

public sealed record CourseRequest(
    string Title, string Description, decimal Price, string Level,
    string? ThumbnailUrl, Guid CategoryId);

public sealed record SectionRequest(string Title, int Order);

public sealed record LessonRequest(
    string Title, string? VideoUrl, int DurationMinutes, int Order, bool IsPreview);

public sealed record ReviewRequest(int Rating, string? Comment);

public sealed class CoursesController : ApiControllerBase
{
    /// <summary>Public catalog of published courses (search/filter/sort/paging).</summary>
    [HttpGet]
    [AllowAnonymous]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? search, [FromQuery] Guid? categoryId, [FromQuery] string? level,
        [FromQuery] string? sortBy, [FromQuery] int pageNumber = 1, [FromQuery] int pageSize = 12,
        CancellationToken cancellationToken = default) =>
        HandleResult(await Mediator.Send(
            new GetCoursesQuery(search, categoryId, level, sortBy, pageNumber, pageSize),
            cancellationToken));

    /// <summary>Course detail with sections/lessons. Drafts only for owner/admin.</summary>
    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<IActionResult> GetById(Guid id, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(new GetCourseByIdQuery(id), cancellationToken));

    /// <summary>Instructor: own courses incl. drafts. Admin: all courses.</summary>
    [HttpGet("my")]
    [Authorize(Policy = "InstructorOrAdmin")]
    public async Task<IActionResult> GetMine(CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(new GetMyCoursesQuery(), cancellationToken));

    /// <summary>Create a course (starts as Draft).</summary>
    [HttpPost]
    [Authorize(Policy = "InstructorOrAdmin")]
    public async Task<IActionResult> Create(CourseRequest request, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(new CreateCourseCommand(
            request.Title, request.Description, request.Price, request.Level,
            request.ThumbnailUrl, request.CategoryId), cancellationToken),
            StatusCodes.Status201Created);

    [HttpPut("{id:guid}")]
    [Authorize(Policy = "InstructorOrAdmin")]
    public async Task<IActionResult> Update(Guid id, CourseRequest request, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(new UpdateCourseCommand(
            id, request.Title, request.Description, request.Price, request.Level,
            request.ThumbnailUrl, request.CategoryId), cancellationToken));

    /// <summary>409 when students are enrolled (unpublish instead).</summary>
    [HttpDelete("{id:guid}")]
    [Authorize(Policy = "InstructorOrAdmin")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(new DeleteCourseCommand(id), cancellationToken));

    [HttpPost("{id:guid}/publish")]
    [Authorize(Policy = "InstructorOrAdmin")]
    public async Task<IActionResult> Publish(Guid id, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(new PublishCourseCommand(id), cancellationToken));

    [HttpPost("{id:guid}/unpublish")]
    [Authorize(Policy = "InstructorOrAdmin")]
    public async Task<IActionResult> Unpublish(Guid id, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(new UnpublishCourseCommand(id), cancellationToken));

    // ------------------------------------------------------------ sections

    [HttpPost("{courseId:guid}/sections")]
    [Authorize(Policy = "InstructorOrAdmin")]
    public async Task<IActionResult> CreateSection(
        Guid courseId, SectionRequest request, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(
            new CreateSectionCommand(courseId, request.Title, request.Order), cancellationToken),
            StatusCodes.Status201Created);

    [HttpPut("{courseId:guid}/sections/{sectionId:guid}")]
    [Authorize(Policy = "InstructorOrAdmin")]
    public async Task<IActionResult> UpdateSection(
        Guid courseId, Guid sectionId, SectionRequest request, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(
            new UpdateSectionCommand(courseId, sectionId, request.Title, request.Order), cancellationToken));

    [HttpDelete("{courseId:guid}/sections/{sectionId:guid}")]
    [Authorize(Policy = "InstructorOrAdmin")]
    public async Task<IActionResult> DeleteSection(
        Guid courseId, Guid sectionId, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(
            new DeleteSectionCommand(courseId, sectionId), cancellationToken));

    // ------------------------------------------------------------ lessons

    [HttpPost("{courseId:guid}/sections/{sectionId:guid}/lessons")]
    [Authorize(Policy = "InstructorOrAdmin")]
    public async Task<IActionResult> CreateLesson(
        Guid courseId, Guid sectionId, LessonRequest request, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(new CreateLessonCommand(
            courseId, sectionId, request.Title, request.VideoUrl,
            request.DurationMinutes, request.Order, request.IsPreview), cancellationToken),
            StatusCodes.Status201Created);

    [HttpPut("{courseId:guid}/sections/{sectionId:guid}/lessons/{lessonId:guid}")]
    [Authorize(Policy = "InstructorOrAdmin")]
    public async Task<IActionResult> UpdateLesson(
        Guid courseId, Guid sectionId, Guid lessonId, LessonRequest request,
        CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(new UpdateLessonCommand(
            courseId, sectionId, lessonId, request.Title, request.VideoUrl,
            request.DurationMinutes, request.Order, request.IsPreview), cancellationToken));

    [HttpDelete("{courseId:guid}/sections/{sectionId:guid}/lessons/{lessonId:guid}")]
    [Authorize(Policy = "InstructorOrAdmin")]
    public async Task<IActionResult> DeleteLesson(
        Guid courseId, Guid sectionId, Guid lessonId, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(
            new DeleteLessonCommand(courseId, sectionId, lessonId), cancellationToken));

    // ------------------------------------------------------------ reviews

    [HttpGet("{courseId:guid}/reviews")]
    [AllowAnonymous]
    public async Task<IActionResult> GetReviews(Guid courseId, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(new GetCourseReviewsQuery(courseId), cancellationToken));

    /// <summary>Enrolled students only, one review per course.</summary>
    [HttpPost("{courseId:guid}/reviews")]
    [Authorize(Policy = "StudentOnly")]
    public async Task<IActionResult> CreateReview(
        Guid courseId, ReviewRequest request, CancellationToken cancellationToken) =>
        HandleResult(await Mediator.Send(
            new CreateReviewCommand(courseId, request.Rating, request.Comment), cancellationToken),
            StatusCodes.Status201Created);
}
