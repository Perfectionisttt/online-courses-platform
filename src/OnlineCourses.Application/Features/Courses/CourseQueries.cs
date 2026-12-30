using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;
using OnlineCourses.Application.Common.Interfaces;
using OnlineCourses.Application.Common.Models;
using OnlineCourses.Domain.Common;
using OnlineCourses.Domain.Enums;

namespace OnlineCourses.Application.Features.Courses;

/// <summary>Public catalog: published courses only, with search/filter/sort/paging.</summary>
public sealed record GetCoursesQuery(
    string? Search = null,
    Guid? CategoryId = null,
    string? Level = null,
    string? SortBy = null,
    int PageNumber = 1,
    int PageSize = 12) : IRequest<Result<PagedResult<CourseCardDto>>>;

public sealed class GetCoursesQueryValidator : AbstractValidator<GetCoursesQuery>
{
    public GetCoursesQueryValidator()
    {
        RuleFor(x => x.Level)
            .Must(l => string.IsNullOrWhiteSpace(l) || Enum.TryParse<CourseLevel>(l, true, out _))
            .WithMessage("Level must be Beginner, Intermediate or Advanced.");
        RuleFor(x => x.SortBy)
            .Must(s => string.IsNullOrWhiteSpace(s)
                       || s.Equals("newest", StringComparison.OrdinalIgnoreCase)
                       || s.Equals("price", StringComparison.OrdinalIgnoreCase)
                       || s.Equals("rating", StringComparison.OrdinalIgnoreCase))
            .WithMessage("SortBy must be newest, price or rating.");
    }
}

public sealed class GetCoursesQueryHandler(IApplicationDbContext db)
    : IRequestHandler<GetCoursesQuery, Result<PagedResult<CourseCardDto>>>
{
    public async Task<Result<PagedResult<CourseCardDto>>> Handle(
        GetCoursesQuery request, CancellationToken cancellationToken)
    {
        var query = CourseMapping.WithDetails(db)
            .Where(c => c.Status == CourseStatus.Published);

        if (!string.IsNullOrWhiteSpace(request.Search))
        {
            var term = request.Search.Trim().ToLower();
            query = query.Where(c => c.Title.ToLower().Contains(term)
                                     || c.Description.ToLower().Contains(term));
        }
        if (request.CategoryId is { } categoryId)
            query = query.Where(c => c.CategoryId == categoryId);
        if (!string.IsNullOrWhiteSpace(request.Level)
            && Enum.TryParse<CourseLevel>(request.Level, true, out var level))
            query = query.Where(c => c.Level == level);

        // Materialize then sort in memory: rating sort needs the computed
        // average, and catalog size here is small. Swap for SQL-side
        // aggregates if the catalog ever grows large.
        var cards = (await query.ToListAsync(cancellationToken))
            .Select(CourseMapping.ToCard).ToList();

        cards = request.SortBy?.ToLowerInvariant() switch
        {
            "price" => cards.OrderBy(c => c.Price).ThenByDescending(c => c.CreatedAtUtc).ToList(),
            "rating" => cards.OrderByDescending(c => c.AverageRating)
                             .ThenByDescending(c => c.ReviewsCount).ToList(),
            _ => cards.OrderByDescending(c => c.CreatedAtUtc).ToList()
        };

        var pageNumber = Math.Max(1, request.PageNumber);
        var pageSize = Math.Clamp(request.PageSize, 1, 50);
        var items = cards.Skip((pageNumber - 1) * pageSize).Take(pageSize).ToList();

        return Result.Success(new PagedResult<CourseCardDto>(items, pageNumber, pageSize, cards.Count));
    }
}

/// <summary>Course detail. Drafts 404 for everyone except owner/admin (not leaked).</summary>
public sealed record GetCourseByIdQuery(Guid Id) : IRequest<Result<CourseDetailDto>>;

public sealed class GetCourseByIdQueryHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : IRequestHandler<GetCourseByIdQuery, Result<CourseDetailDto>>
{
    public async Task<Result<CourseDetailDto>> Handle(
        GetCourseByIdQuery request, CancellationToken cancellationToken)
    {
        var course = await CourseMapping.WithDetails(db)
            .FirstOrDefaultAsync(c => c.Id == request.Id, cancellationToken);
        if (course is null || !CourseMapping.CanSee(course, currentUser))
            return Result.Failure<CourseDetailDto>(Error.NotFound("Course not found."));

        return Result.Success(CourseMapping.ToDetail(course));
    }
}

/// <summary>Instructor: own courses including drafts. Admin: all courses.</summary>
public sealed record GetMyCoursesQuery : IRequest<Result<IReadOnlyList<CourseCardDto>>>;

public sealed class GetMyCoursesQueryHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : IRequestHandler<GetMyCoursesQuery, Result<IReadOnlyList<CourseCardDto>>>
{
    public async Task<Result<IReadOnlyList<CourseCardDto>>> Handle(
        GetMyCoursesQuery request, CancellationToken cancellationToken)
    {
        if (currentUser.UserId is not { } userId)
            return Result.Failure<IReadOnlyList<CourseCardDto>>(Error.Unauthorized("Not authenticated."));

        var query = CourseMapping.WithDetails(db);
        if (currentUser.Role != UserRole.Admin)
            query = query.Where(c => c.InstructorId == userId);

        var cards = (await query.ToListAsync(cancellationToken))
            .Select(CourseMapping.ToCard)
            .OrderByDescending(c => c.CreatedAtUtc)
            .ToList();
        return Result.Success<IReadOnlyList<CourseCardDto>>(cards);
    }
}
