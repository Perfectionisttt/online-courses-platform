using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;
using OnlineCourses.Application.Common.Interfaces;
using OnlineCourses.Domain.Common;
using OnlineCourses.Domain.Entities;
using OnlineCourses.Domain.Enums;

namespace OnlineCourses.Application.Features.Reviews;

public sealed record ReviewDto(
    Guid Id, string StudentName, int Rating, string? Comment, DateTime CreatedAtUtc);

public sealed record GetCourseReviewsQuery(Guid CourseId)
    : IRequest<Result<IReadOnlyList<ReviewDto>>>;

public sealed class GetCourseReviewsQueryHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : IRequestHandler<GetCourseReviewsQuery, Result<IReadOnlyList<ReviewDto>>>
{
    public async Task<Result<IReadOnlyList<ReviewDto>>> Handle(
        GetCourseReviewsQuery request, CancellationToken cancellationToken)
    {
        var course = await db.Courses.AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == request.CourseId, cancellationToken);
        var canSee = course is not null
            && (course.Status == CourseStatus.Published
                || currentUser.Role == UserRole.Admin
                || course.InstructorId == currentUser.UserId);
        if (!canSee)
            return Result.Failure<IReadOnlyList<ReviewDto>>(Error.NotFound("Course not found."));

        var reviews = await db.Reviews.AsNoTracking()
            .Where(r => r.CourseId == request.CourseId)
            .OrderByDescending(r => r.CreatedAtUtc)
            .Select(r => new ReviewDto(r.Id, r.Student!.FullName, r.Rating, r.Comment, r.CreatedAtUtc))
            .ToListAsync(cancellationToken);
        return Result.Success<IReadOnlyList<ReviewDto>>(reviews);
    }
}

/// <summary>One review per enrolled student per course.</summary>
public sealed record CreateReviewCommand(Guid CourseId, int Rating, string? Comment)
    : IRequest<Result<ReviewDto>>;

public sealed class CreateReviewCommandValidator : AbstractValidator<CreateReviewCommand>
{
    public CreateReviewCommandValidator()
    {
        RuleFor(x => x.Rating).InclusiveBetween(1, 5);
        RuleFor(x => x.Comment).MaximumLength(2000);
    }
}

public sealed class CreateReviewCommandHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : IRequestHandler<CreateReviewCommand, Result<ReviewDto>>
{
    public async Task<Result<ReviewDto>> Handle(CreateReviewCommand request, CancellationToken cancellationToken)
    {
        if (currentUser.UserId is not { } studentId)
            return Result.Failure<ReviewDto>(Error.Unauthorized("Not authenticated."));
        if (!await db.Courses.AnyAsync(c => c.Id == request.CourseId, cancellationToken))
            return Result.Failure<ReviewDto>(Error.NotFound("Course not found."));
        if (!await db.Enrollments.AnyAsync(
                e => e.StudentId == studentId && e.CourseId == request.CourseId, cancellationToken))
            return Result.Failure<ReviewDto>(
                Error.Forbidden("Only enrolled students can review this course."));
        if (await db.Reviews.AnyAsync(
                r => r.StudentId == studentId && r.CourseId == request.CourseId, cancellationToken))
            return Result.Failure<ReviewDto>(
                Error.Conflict("You have already reviewed this course."));

        var review = new Review(studentId, request.CourseId, request.Rating, request.Comment);
        db.Reviews.Add(review);
        await db.SaveChangesAsync(cancellationToken);

        var studentName = await db.Users.AsNoTracking()
            .Where(u => u.Id == studentId).Select(u => u.FullName)
            .FirstAsync(cancellationToken);
        return Result.Success(new ReviewDto(
            review.Id, studentName, review.Rating, review.Comment, review.CreatedAtUtc));
    }
}
