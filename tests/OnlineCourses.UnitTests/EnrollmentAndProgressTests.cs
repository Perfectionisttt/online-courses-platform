using Microsoft.EntityFrameworkCore;
using OnlineCourses.Application.Features.Enrollments;
using OnlineCourses.Domain.Enums;

namespace OnlineCourses.UnitTests;

public sealed class EnrollmentAndProgressTests
{
    [Fact]
    public async Task Enroll_InPublishedCourse_Succeeds()
    {
        using var db = new TestDb();
        var (_, student, course, _) = await db.SeedCourseAsync();
        var handler = new EnrollCommandHandler(db.Context, FakeCurrentUser.As(student));

        var result = await handler.Handle(new EnrollCommand(course.Id), CancellationToken.None);

        Assert.True(result.IsSuccess);
        Assert.Equal(course.Id, result.Value!.CourseId);
        Assert.Equal(0, result.Value.ProgressPercent);
        Assert.Equal(4, result.Value.TotalLessons);
    }

    [Fact]
    public async Task Enroll_TwiceInSameCourse_IsRejectedAsConflict()
    {
        using var db = new TestDb();
        var (_, student, course, _) = await db.SeedCourseAsync();
        var handler = new EnrollCommandHandler(db.Context, FakeCurrentUser.As(student));

        var first = await handler.Handle(new EnrollCommand(course.Id), CancellationToken.None);
        var second = await handler.Handle(new EnrollCommand(course.Id), CancellationToken.None);

        Assert.True(first.IsSuccess);
        Assert.True(second.IsFailure);
        Assert.Equal("Conflict", second.Error.Code);
    }

    [Fact]
    public async Task Enroll_InDraftCourse_IsNotFound()
    {
        using var db = new TestDb();
        var (_, student, course, _) = await db.SeedCourseAsync(publish: false);
        var handler = new EnrollCommandHandler(db.Context, FakeCurrentUser.As(student));

        var result = await handler.Handle(new EnrollCommand(course.Id), CancellationToken.None);

        Assert.True(result.IsFailure);
        Assert.Equal("NotFound", result.Error.Code);
    }

    [Fact]
    public async Task Progress_IsCompletedOverTotalLessons()
    {
        using var db = new TestDb();
        var (_, student, course, lessons) = await db.SeedCourseAsync();
        var currentUser = FakeCurrentUser.As(student);
        await new EnrollCommandHandler(db.Context, currentUser)
            .Handle(new EnrollCommand(course.Id), CancellationToken.None);
        var complete = new CompleteLessonCommandHandler(db.Context, currentUser);

        var afterOne = await complete.Handle(
            new CompleteLessonCommand(course.Id, lessons[0].Id), CancellationToken.None);
        var afterTwo = await complete.Handle(
            new CompleteLessonCommand(course.Id, lessons[1].Id), CancellationToken.None);

        Assert.Equal(25, afterOne.Value!.ProgressPercent);
        Assert.Equal(50, afterTwo.Value!.ProgressPercent);
        Assert.Equal(2, afterTwo.Value.CompletedLessons);
        Assert.Null(afterTwo.Value.CertificateCode);
    }

    [Fact]
    public async Task CompletingAllLessons_IssuesCertificateWithUniqueCode()
    {
        using var db = new TestDb();
        var (_, student, course, lessons) = await db.SeedCourseAsync();
        var currentUser = FakeCurrentUser.As(student);
        await new EnrollCommandHandler(db.Context, currentUser)
            .Handle(new EnrollCommand(course.Id), CancellationToken.None);
        var complete = new CompleteLessonCommandHandler(db.Context, currentUser);

        ProgressDto? last = null;
        foreach (var lesson in lessons)
            last = (await complete.Handle(
                new CompleteLessonCommand(course.Id, lesson.Id), CancellationToken.None)).Value;

        Assert.Equal(100, last!.ProgressPercent);
        Assert.NotNull(last.CertificateCode);
        Assert.StartsWith("OC-", last.CertificateCode);
        Assert.Equal(11, last.CertificateCode!.Length);
        Assert.Equal(1, await db.Context.Certificates.CountAsync());

        // Completing again is idempotent and keeps the same certificate.
        var again = await complete.Handle(
            new CompleteLessonCommand(course.Id, lessons[0].Id), CancellationToken.None);
        Assert.Equal(last.CertificateCode, again.Value!.CertificateCode);
        Assert.Equal(1, await db.Context.Certificates.CountAsync());
    }

    [Fact]
    public async Task IncompleteLesson_ReducesProgress_ButKeepsCertificate()
    {
        using var db = new TestDb();
        var (_, student, course, lessons) = await db.SeedCourseAsync();
        var currentUser = FakeCurrentUser.As(student);
        await new EnrollCommandHandler(db.Context, currentUser)
            .Handle(new EnrollCommand(course.Id), CancellationToken.None);
        var complete = new CompleteLessonCommandHandler(db.Context, currentUser);
        foreach (var lesson in lessons)
            await complete.Handle(new CompleteLessonCommand(course.Id, lesson.Id), CancellationToken.None);

        var result = await new IncompleteLessonCommandHandler(db.Context, currentUser)
            .Handle(new IncompleteLessonCommand(course.Id, lessons[0].Id), CancellationToken.None);

        Assert.Equal(75, result.Value!.ProgressPercent);
        Assert.NotNull(result.Value.CertificateCode); // never revoked
    }

    [Fact]
    public async Task CompleteLesson_WhenNotEnrolled_IsForbidden()
    {
        using var db = new TestDb();
        var (_, student, course, lessons) = await db.SeedCourseAsync();
        var handler = new CompleteLessonCommandHandler(db.Context, FakeCurrentUser.As(student));

        var result = await handler.Handle(
            new CompleteLessonCommand(course.Id, lessons[0].Id), CancellationToken.None);

        Assert.True(result.IsFailure);
        Assert.Equal("Forbidden", result.Error.Code);
    }
}
