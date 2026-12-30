using System.Security.Cryptography;
using MediatR;
using Microsoft.EntityFrameworkCore;
using OnlineCourses.Application.Common.Interfaces;
using OnlineCourses.Domain.Common;
using OnlineCourses.Domain.Entities;
using OnlineCourses.Domain.Enums;

namespace OnlineCourses.Application.Features.Enrollments;

public record EnrollmentDto(
    Guid Id, Guid CourseId, string CourseTitle, string? ThumbnailUrl,
    DateTime EnrolledAtUtc, int ProgressPercent, int CompletedLessons, int TotalLessons);

/// <summary>Enrollment plus which lessons are already completed (player page).</summary>
public sealed record EnrollmentDetailDto(
    Guid Id, Guid CourseId, string CourseTitle, string? ThumbnailUrl,
    DateTime EnrolledAtUtc, int ProgressPercent, int CompletedLessons, int TotalLessons,
    IReadOnlyList<Guid> CompletedLessonIds)
    : EnrollmentDto(Id, CourseId, CourseTitle, ThumbnailUrl, EnrolledAtUtc,
        ProgressPercent, CompletedLessons, TotalLessons);

public sealed record ProgressDto(
    int ProgressPercent, int CompletedLessons, int TotalLessons, string? CertificateCode);

/// <summary>Progress math + certificate issuing, shared by the handlers below.</summary>
internal static class ProgressHelper
{
    public static int Percent(int completed, int total) =>
        total == 0 ? 0 : (int)Math.Round(completed * 100.0 / total);

    public static async Task<List<Guid>> CourseLessonIdsAsync(
        IApplicationDbContext db, Guid courseId, CancellationToken cancellationToken) =>
        await db.Lessons
            .Where(l => db.Sections.Any(s => s.Id == l.SectionId && s.CourseId == courseId))
            .Select(l => l.Id)
            .ToListAsync(cancellationToken);

    public static async Task<EnrollmentDto> ToDtoAsync(
        IApplicationDbContext db, Enrollment enrollment, CancellationToken cancellationToken)
    {
        var course = await db.Courses.AsNoTracking()
            .FirstAsync(c => c.Id == enrollment.CourseId, cancellationToken);
        var lessonIds = await CourseLessonIdsAsync(db, enrollment.CourseId, cancellationToken);
        var completed = await db.LessonProgress
            .CountAsync(p => p.EnrollmentId == enrollment.Id && lessonIds.Contains(p.LessonId),
                cancellationToken);
        return new EnrollmentDto(enrollment.Id, course.Id, course.Title, course.ThumbnailUrl,
            enrollment.EnrolledAtUtc, Percent(completed, lessonIds.Count), completed, lessonIds.Count);
    }

    /// <summary>
    /// Issues a certificate when progress hits 100% (once per student/course).
    /// Returns the certificate code, or the existing one if already issued.
    /// </summary>
    public static async Task<string?> EnsureCertificateAsync(
        IApplicationDbContext db, Guid studentId, Guid courseId,
        int completed, int total, CancellationToken cancellationToken)
    {
        var existing = await db.Certificates.AsNoTracking()
            .FirstOrDefaultAsync(c => c.StudentId == studentId && c.CourseId == courseId, cancellationToken);
        if (existing is not null) return existing.Code;
        if (total == 0 || completed < total) return null;

        // OC-XXXXXXXX with an unambiguous alphabet; retry on the (rare) collision.
        const string alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
        for (var attempt = 0; attempt < 10; attempt++)
        {
            var code = "OC-" + string.Create(8, alphabet, (span, chars) =>
            {
                for (var i = 0; i < span.Length; i++)
                    span[i] = chars[RandomNumberGenerator.GetInt32(chars.Length)];
            });
            if (await db.Certificates.AnyAsync(c => c.Code == code, cancellationToken))
                continue;
            db.Certificates.Add(new Certificate(studentId, courseId, code));
            await db.SaveChangesAsync(cancellationToken);
            return code;
        }
        throw new DomainException("Could not generate a unique certificate code.");
    }
}

// ------------------------------------------------------------------ enroll

/// <summary>Direct enrollment (no payment step in this version).</summary>
public sealed record EnrollCommand(Guid CourseId) : IRequest<Result<EnrollmentDto>>;

public sealed class EnrollCommandHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : IRequestHandler<EnrollCommand, Result<EnrollmentDto>>
{
    public async Task<Result<EnrollmentDto>> Handle(EnrollCommand request, CancellationToken cancellationToken)
    {
        if (currentUser.UserId is not { } studentId)
            return Result.Failure<EnrollmentDto>(Error.Unauthorized("Not authenticated."));

        var course = await db.Courses.AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == request.CourseId, cancellationToken);
        // Drafts are invisible to students, so they 404 here too.
        if (course is null || course.Status != CourseStatus.Published)
            return Result.Failure<EnrollmentDto>(Error.NotFound("Course not found."));
        if (await db.Enrollments.AnyAsync(
                e => e.StudentId == studentId && e.CourseId == request.CourseId, cancellationToken))
            return Result.Failure<EnrollmentDto>(
                Error.Conflict("You are already enrolled in this course."));

        var enrollment = new Enrollment(studentId, request.CourseId);
        db.Enrollments.Add(enrollment);
        await db.SaveChangesAsync(cancellationToken);
        return Result.Success(await ProgressHelper.ToDtoAsync(db, enrollment, cancellationToken));
    }
}

public sealed record GetMyEnrollmentsQuery : IRequest<Result<IReadOnlyList<EnrollmentDto>>>;

public sealed class GetMyEnrollmentsQueryHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : IRequestHandler<GetMyEnrollmentsQuery, Result<IReadOnlyList<EnrollmentDto>>>
{
    public async Task<Result<IReadOnlyList<EnrollmentDto>>> Handle(
        GetMyEnrollmentsQuery request, CancellationToken cancellationToken)
    {
        if (currentUser.UserId is not { } studentId)
            return Result.Failure<IReadOnlyList<EnrollmentDto>>(Error.Unauthorized("Not authenticated."));

        var enrollments = await db.Enrollments.AsNoTracking()
            .Where(e => e.StudentId == studentId)
            .OrderByDescending(e => e.EnrolledAtUtc)
            .ToListAsync(cancellationToken);

        var result = new List<EnrollmentDto>();
        foreach (var enrollment in enrollments)
            result.Add(await ProgressHelper.ToDtoAsync(db, enrollment, cancellationToken));
        return Result.Success<IReadOnlyList<EnrollmentDto>>(result);
    }
}

public sealed record GetMyEnrollmentQuery(Guid CourseId) : IRequest<Result<EnrollmentDetailDto>>;

public sealed class GetMyEnrollmentQueryHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : IRequestHandler<GetMyEnrollmentQuery, Result<EnrollmentDetailDto>>
{
    public async Task<Result<EnrollmentDetailDto>> Handle(
        GetMyEnrollmentQuery request, CancellationToken cancellationToken)
    {
        if (currentUser.UserId is not { } studentId)
            return Result.Failure<EnrollmentDetailDto>(Error.Unauthorized("Not authenticated."));

        var enrollment = await db.Enrollments.AsNoTracking().FirstOrDefaultAsync(
            e => e.StudentId == studentId && e.CourseId == request.CourseId, cancellationToken);
        if (enrollment is null)
            return Result.Failure<EnrollmentDetailDto>(
                Error.NotFound("You are not enrolled in this course."));

        var dto = await ProgressHelper.ToDtoAsync(db, enrollment, cancellationToken);
        var completedIds = await db.LessonProgress.AsNoTracking()
            .Where(p => p.EnrollmentId == enrollment.Id)
            .Select(p => p.LessonId)
            .ToListAsync(cancellationToken);
        return Result.Success(new EnrollmentDetailDto(dto.Id, dto.CourseId, dto.CourseTitle,
            dto.ThumbnailUrl, dto.EnrolledAtUtc, dto.ProgressPercent, dto.CompletedLessons,
            dto.TotalLessons, completedIds));
    }
}

// ------------------------------------------------------------------ progress

public sealed record CompleteLessonCommand(Guid CourseId, Guid LessonId)
    : IRequest<Result<ProgressDto>>;
public sealed record IncompleteLessonCommand(Guid CourseId, Guid LessonId)
    : IRequest<Result<ProgressDto>>;

/// <summary>Shared complete/incomplete logic; only enrolled students, own course lessons.</summary>
public abstract class SetLessonProgressHandler(
    IApplicationDbContext db, ICurrentUserService currentUser, bool complete)
{
    protected async Task<Result<ProgressDto>> HandleAsync(
        Guid courseId, Guid lessonId, CancellationToken cancellationToken)
    {
        if (currentUser.UserId is not { } studentId)
            return Result.Failure<ProgressDto>(Error.Unauthorized("Not authenticated."));

        var enrollment = await db.Enrollments.FirstOrDefaultAsync(
            e => e.StudentId == studentId && e.CourseId == courseId, cancellationToken);
        if (enrollment is null)
            return Result.Failure<ProgressDto>(
                Error.Forbidden("You must be enrolled in this course to track progress."));

        var lessonIds = await ProgressHelper.CourseLessonIdsAsync(db, courseId, cancellationToken);
        if (!lessonIds.Contains(lessonId))
            return Result.Failure<ProgressDto>(Error.NotFound("Lesson not found in this course."));

        var progress = await db.LessonProgress.FirstOrDefaultAsync(
            p => p.EnrollmentId == enrollment.Id && p.LessonId == lessonId, cancellationToken);

        if (complete && progress is null)
            db.LessonProgress.Add(new LessonProgress(enrollment.Id, lessonId));
        else if (!complete && progress is not null)
            db.LessonProgress.Remove(progress);
        await db.SaveChangesAsync(cancellationToken);

        var completed = await db.LessonProgress.CountAsync(
            p => p.EnrollmentId == enrollment.Id && lessonIds.Contains(p.LessonId), cancellationToken);

        // Certificate is auto-issued at 100% and never revoked afterwards.
        var certificateCode = await ProgressHelper.EnsureCertificateAsync(
            db, studentId, courseId, completed, lessonIds.Count, cancellationToken);

        return Result.Success(new ProgressDto(
            ProgressHelper.Percent(completed, lessonIds.Count),
            completed, lessonIds.Count, certificateCode));
    }
}

public sealed class CompleteLessonCommandHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : SetLessonProgressHandler(db, currentUser, complete: true),
      IRequestHandler<CompleteLessonCommand, Result<ProgressDto>>
{
    public Task<Result<ProgressDto>> Handle(CompleteLessonCommand request, CancellationToken cancellationToken) =>
        HandleAsync(request.CourseId, request.LessonId, cancellationToken);
}

public sealed class IncompleteLessonCommandHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : SetLessonProgressHandler(db, currentUser, complete: false),
      IRequestHandler<IncompleteLessonCommand, Result<ProgressDto>>
{
    public Task<Result<ProgressDto>> Handle(IncompleteLessonCommand request, CancellationToken cancellationToken) =>
        HandleAsync(request.CourseId, request.LessonId, cancellationToken);
}
