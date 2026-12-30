using Microsoft.EntityFrameworkCore;
using OnlineCourses.Application.Common.Interfaces;
using OnlineCourses.Domain.Entities;
using OnlineCourses.Domain.Enums;

namespace OnlineCourses.Application.Features.Courses;

/// <summary>Course summary used in catalog grids and "my courses" lists.</summary>
public record CourseCardDto(
    Guid Id,
    string Title,
    string Description,
    decimal Price,
    string Level,
    string? ThumbnailUrl,
    string Status,
    Guid CategoryId,
    string CategoryName,
    Guid InstructorId,
    string InstructorName,
    int LessonsCount,
    int TotalDurationMinutes,
    int EnrollmentsCount,
    double AverageRating,
    int ReviewsCount,
    DateTime CreatedAtUtc);

public sealed record LessonDto(
    Guid Id, string Title, string? VideoUrl, int DurationMinutes, int Order, bool IsPreview);

public sealed record SectionDto(
    Guid Id, string Title, int Order, IReadOnlyList<LessonDto> Lessons);

/// <summary>Full course page: the card fields plus ordered sections/lessons.</summary>
public sealed record CourseDetailDto(
    Guid Id,
    string Title,
    string Description,
    decimal Price,
    string Level,
    string? ThumbnailUrl,
    string Status,
    Guid CategoryId,
    string CategoryName,
    Guid InstructorId,
    string InstructorName,
    int LessonsCount,
    int TotalDurationMinutes,
    int EnrollmentsCount,
    double AverageRating,
    int ReviewsCount,
    DateTime CreatedAtUtc,
    IReadOnlyList<SectionDto> Sections)
    : CourseCardDto(Id, Title, Description, Price, Level, ThumbnailUrl, Status,
        CategoryId, CategoryName, InstructorId, InstructorName, LessonsCount,
        TotalDurationMinutes, EnrollmentsCount, AverageRating, ReviewsCount, CreatedAtUtc);

/// <summary>Shared course loading + DTO mapping for the course feature handlers.</summary>
internal static class CourseMapping
{
    /// <summary>Course with everything a card/detail needs, in one query.</summary>
    public static IQueryable<Course> WithDetails(IApplicationDbContext db, bool tracking = false)
    {
        var query = db.Courses
            .Include(c => c.Category)
            .Include(c => c.Instructor)
            .Include(c => c.Sections).ThenInclude(s => s.Lessons)
            .Include(c => c.Enrollments)
            .Include(c => c.Reviews);
        return tracking ? query : query.AsNoTracking();
    }

    public static CourseCardDto ToCard(Course c)
    {
        var lessons = c.Sections.SelectMany(s => s.Lessons).ToList();
        return new CourseCardDto(
            c.Id, c.Title, c.Description, c.Price, c.Level.ToString(), c.ThumbnailUrl,
            c.Status.ToString(), c.CategoryId, c.Category?.Name ?? string.Empty,
            c.InstructorId, c.Instructor?.FullName ?? string.Empty,
            lessons.Count, lessons.Sum(l => l.DurationMinutes),
            c.Enrollments.Count,
            c.Reviews.Count == 0 ? 0 : Math.Round(c.Reviews.Average(r => r.Rating), 2),
            c.Reviews.Count, c.CreatedAtUtc);
    }

    public static CourseDetailDto ToDetail(Course c)
    {
        var card = ToCard(c);
        var sections = c.Sections.OrderBy(s => s.Order).ThenBy(s => s.CreatedAtUtc)
            .Select(s => new SectionDto(s.Id, s.Title, s.Order,
                s.Lessons.OrderBy(l => l.Order).ThenBy(l => l.CreatedAtUtc)
                    .Select(ToLesson).ToList()))
            .ToList();
        return new CourseDetailDto(
            card.Id, card.Title, card.Description, card.Price, card.Level, card.ThumbnailUrl,
            card.Status, card.CategoryId, card.CategoryName, card.InstructorId, card.InstructorName,
            card.LessonsCount, card.TotalDurationMinutes, card.EnrollmentsCount,
            card.AverageRating, card.ReviewsCount, card.CreatedAtUtc, sections);
    }

    public static LessonDto ToLesson(Lesson l) =>
        new(l.Id, l.Title, l.VideoUrl, l.DurationMinutes, l.Order, l.IsPreview);

    /// <summary>Drafts are visible only to their owner instructor and to admins.</summary>
    public static bool CanSee(Course course, ICurrentUserService currentUser) =>
        course.Status == CourseStatus.Published
        || currentUser.Role == UserRole.Admin
        || (currentUser.UserId is { } uid && course.InstructorId == uid);

    /// <summary>Instructors manage only their own courses; admins manage any.</summary>
    public static bool CanManage(Course course, ICurrentUserService currentUser) =>
        currentUser.Role == UserRole.Admin
        || (currentUser.Role == UserRole.Instructor
            && currentUser.UserId is { } uid && course.InstructorId == uid);
}
