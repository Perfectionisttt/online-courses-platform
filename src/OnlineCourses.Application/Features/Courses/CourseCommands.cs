using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;
using OnlineCourses.Application.Common.Interfaces;
using OnlineCourses.Domain.Common;
using OnlineCourses.Domain.Entities;
using OnlineCourses.Domain.Enums;

namespace OnlineCourses.Application.Features.Courses;

// Shared validation for the create/update course payload.
internal static class CoursePayloadRules
{
    public static void Apply<T>(AbstractValidator<T> v,
        Func<T, string> title, Func<T, string> description, Func<T, decimal> price,
        Func<T, string> level, Func<T, string?> thumbnailUrl, Func<T, Guid> categoryId)
    {
        v.RuleFor(x => title(x)).NotEmpty().MaximumLength(200);
        v.RuleFor(x => description(x)).NotEmpty().MaximumLength(4000);
        v.RuleFor(x => price(x)).GreaterThanOrEqualTo(0)
            .WithMessage("Price cannot be negative (use 0 for a free course).");
        v.RuleFor(x => level(x))
            .Must(l => Enum.TryParse<CourseLevel>(l, true, out _))
            .WithMessage("Level must be Beginner, Intermediate or Advanced.");
        v.RuleFor(x => thumbnailUrl(x)).MaximumLength(1000);
        v.RuleFor(x => categoryId(x)).NotEmpty();
    }
}

public sealed record CreateCourseCommand(
    string Title, string Description, decimal Price, string Level,
    string? ThumbnailUrl, Guid CategoryId) : IRequest<Result<CourseDetailDto>>;

public sealed class CreateCourseCommandValidator : AbstractValidator<CreateCourseCommand>
{
    public CreateCourseCommandValidator() => CoursePayloadRules.Apply(this,
        x => x.Title, x => x.Description, x => x.Price, x => x.Level,
        x => x.ThumbnailUrl, x => x.CategoryId);
}

public sealed class CreateCourseCommandHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : IRequestHandler<CreateCourseCommand, Result<CourseDetailDto>>
{
    public async Task<Result<CourseDetailDto>> Handle(CreateCourseCommand request, CancellationToken cancellationToken)
    {
        if (currentUser.UserId is not { } instructorId)
            return Result.Failure<CourseDetailDto>(Error.Unauthorized("Not authenticated."));
        if (!await db.Categories.AnyAsync(c => c.Id == request.CategoryId, cancellationToken))
            return Result.Failure<CourseDetailDto>(Error.NotFound("Category not found."));

        var course = new Course(request.Title, request.Description, request.Price,
            Enum.Parse<CourseLevel>(request.Level, true), request.ThumbnailUrl,
            instructorId, request.CategoryId); // starts as Draft
        db.Courses.Add(course);
        await db.SaveChangesAsync(cancellationToken);

        var created = await CourseMapping.WithDetails(db)
            .FirstAsync(c => c.Id == course.Id, cancellationToken);
        return Result.Success(CourseMapping.ToDetail(created));
    }
}

public sealed record UpdateCourseCommand(
    Guid Id, string Title, string Description, decimal Price, string Level,
    string? ThumbnailUrl, Guid CategoryId) : IRequest<Result<CourseDetailDto>>;

public sealed class UpdateCourseCommandValidator : AbstractValidator<UpdateCourseCommand>
{
    public UpdateCourseCommandValidator() => CoursePayloadRules.Apply(this,
        x => x.Title, x => x.Description, x => x.Price, x => x.Level,
        x => x.ThumbnailUrl, x => x.CategoryId);
}

public sealed class UpdateCourseCommandHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : IRequestHandler<UpdateCourseCommand, Result<CourseDetailDto>>
{
    public async Task<Result<CourseDetailDto>> Handle(UpdateCourseCommand request, CancellationToken cancellationToken)
    {
        var course = await CourseMapping.WithDetails(db, tracking: true)
            .FirstOrDefaultAsync(c => c.Id == request.Id, cancellationToken);
        if (course is null)
            return Result.Failure<CourseDetailDto>(Error.NotFound("Course not found."));
        if (!CourseMapping.CanManage(course, currentUser))
            return Result.Failure<CourseDetailDto>(
                Error.Forbidden("You can only edit your own courses."));
        if (!await db.Categories.AnyAsync(c => c.Id == request.CategoryId, cancellationToken))
            return Result.Failure<CourseDetailDto>(Error.NotFound("Category not found."));

        course.Update(request.Title, request.Description, request.Price,
            Enum.Parse<CourseLevel>(request.Level, true), request.ThumbnailUrl, request.CategoryId);
        await db.SaveChangesAsync(cancellationToken);

        // Reload so category/instructor names reflect the update.
        var updated = await CourseMapping.WithDetails(db)
            .FirstAsync(c => c.Id == course.Id, cancellationToken);
        return Result.Success(CourseMapping.ToDetail(updated));
    }
}

public sealed record DeleteCourseCommand(Guid Id) : IRequest<Result>;

public sealed class DeleteCourseCommandHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : IRequestHandler<DeleteCourseCommand, Result>
{
    public async Task<Result> Handle(DeleteCourseCommand request, CancellationToken cancellationToken)
    {
        var course = await db.Courses.FirstOrDefaultAsync(c => c.Id == request.Id, cancellationToken);
        if (course is null)
            return Result.Failure(Error.NotFound("Course not found."));
        if (!CourseMapping.CanManage(course, currentUser))
            return Result.Failure(Error.Forbidden("You can only delete your own courses."));
        if (await db.Enrollments.AnyAsync(e => e.CourseId == request.Id, cancellationToken))
            return Result.Failure(Error.Conflict(
                "Course cannot be deleted because students are enrolled. Unpublish it instead."));

        db.Courses.Remove(course); // sections/lessons cascade
        await db.SaveChangesAsync(cancellationToken);
        return Result.Success();
    }
}

public sealed record PublishCourseCommand(Guid Id) : IRequest<Result<CourseDetailDto>>;
public sealed record UnpublishCourseCommand(Guid Id) : IRequest<Result<CourseDetailDto>>;

/// <summary>Shared publish/unpublish logic (owner instructor or admin).</summary>
public abstract class SetCourseStatusHandler(
    IApplicationDbContext db, ICurrentUserService currentUser, bool publish)
{
    protected async Task<Result<CourseDetailDto>> HandleAsync(Guid id, CancellationToken cancellationToken)
    {
        var course = await CourseMapping.WithDetails(db, tracking: true)
            .FirstOrDefaultAsync(c => c.Id == id, cancellationToken);
        if (course is null)
            return Result.Failure<CourseDetailDto>(Error.NotFound("Course not found."));
        if (!CourseMapping.CanManage(course, currentUser))
            return Result.Failure<CourseDetailDto>(
                Error.Forbidden("You can only publish/unpublish your own courses."));

        if (publish) course.Publish(); else course.Unpublish();
        await db.SaveChangesAsync(cancellationToken);
        return Result.Success(CourseMapping.ToDetail(course));
    }
}

public sealed class PublishCourseCommandHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : SetCourseStatusHandler(db, currentUser, publish: true),
      IRequestHandler<PublishCourseCommand, Result<CourseDetailDto>>
{
    public Task<Result<CourseDetailDto>> Handle(PublishCourseCommand request, CancellationToken cancellationToken) =>
        HandleAsync(request.Id, cancellationToken);
}

public sealed class UnpublishCourseCommandHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : SetCourseStatusHandler(db, currentUser, publish: false),
      IRequestHandler<UnpublishCourseCommand, Result<CourseDetailDto>>
{
    public Task<Result<CourseDetailDto>> Handle(UnpublishCourseCommand request, CancellationToken cancellationToken) =>
        HandleAsync(request.Id, cancellationToken);
}
