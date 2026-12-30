using OnlineCourses.Application.Features.Courses;
using OnlineCourses.Domain.Entities;
using OnlineCourses.Domain.Enums;

namespace OnlineCourses.UnitTests;

public sealed class CourseVisibilityAndOwnershipTests
{
    [Fact]
    public async Task DraftCourse_IsHiddenFromPublicList()
    {
        using var db = new TestDb();
        await db.SeedCourseAsync(publish: false);
        var handler = new GetCoursesQueryHandler(db.Context);

        var result = await handler.Handle(new GetCoursesQuery(), CancellationToken.None);

        Assert.True(result.IsSuccess);
        Assert.Equal(0, result.Value!.TotalCount);
    }

    [Fact]
    public async Task DraftCourse_DetailIsNotFoundForAnonymousAndStudents()
    {
        using var db = new TestDb();
        var (_, student, course, _) = await db.SeedCourseAsync(publish: false);

        var anonymous = await new GetCourseByIdQueryHandler(db.Context, FakeCurrentUser.Anonymous)
            .Handle(new GetCourseByIdQuery(course.Id), CancellationToken.None);
        var asStudent = await new GetCourseByIdQueryHandler(db.Context, FakeCurrentUser.As(student))
            .Handle(new GetCourseByIdQuery(course.Id), CancellationToken.None);

        Assert.Equal("NotFound", anonymous.Error.Code);
        Assert.Equal("NotFound", asStudent.Error.Code);
    }

    [Fact]
    public async Task DraftCourse_DetailIsVisibleToOwnerAndAdmin()
    {
        using var db = new TestDb();
        var (instructor, _, course, _) = await db.SeedCourseAsync(publish: false);
        var admin = new User("admin@test.local", "hash", "Admin", UserRole.Admin);
        db.Context.Users.Add(admin);
        await db.Context.SaveChangesAsync();

        var asOwner = await new GetCourseByIdQueryHandler(db.Context, FakeCurrentUser.As(instructor))
            .Handle(new GetCourseByIdQuery(course.Id), CancellationToken.None);
        var asAdmin = await new GetCourseByIdQueryHandler(db.Context, FakeCurrentUser.As(admin))
            .Handle(new GetCourseByIdQuery(course.Id), CancellationToken.None);

        Assert.True(asOwner.IsSuccess);
        Assert.Equal("Draft", asOwner.Value!.Status);
        Assert.True(asAdmin.IsSuccess);
    }

    [Fact]
    public async Task Instructor_CannotEditAnotherInstructorsCourse()
    {
        using var db = new TestDb();
        var (_, _, course, _) = await db.SeedCourseAsync();
        var otherInstructor = new User("other@test.local", "hash", "Other", UserRole.Instructor);
        db.Context.Users.Add(otherInstructor);
        await db.Context.SaveChangesAsync();

        var handler = new UpdateCourseCommandHandler(db.Context, FakeCurrentUser.As(otherInstructor));
        var result = await handler.Handle(new UpdateCourseCommand(
            course.Id, "Hijacked", "Nope", 0m, "Beginner", null, course.CategoryId),
            CancellationToken.None);

        Assert.True(result.IsFailure);
        Assert.Equal("Forbidden", result.Error.Code);
    }

    [Fact]
    public async Task Instructor_CannotPublishAnotherInstructorsCourse()
    {
        using var db = new TestDb();
        var (_, _, course, _) = await db.SeedCourseAsync(publish: false);
        var otherInstructor = new User("other@test.local", "hash", "Other", UserRole.Instructor);
        db.Context.Users.Add(otherInstructor);
        await db.Context.SaveChangesAsync();

        var result = await new PublishCourseCommandHandler(db.Context, FakeCurrentUser.As(otherInstructor))
            .Handle(new PublishCourseCommand(course.Id), CancellationToken.None);

        Assert.True(result.IsFailure);
        Assert.Equal("Forbidden", result.Error.Code);
    }

    [Fact]
    public async Task CourseWithEnrollments_CannotBeDeleted()
    {
        using var db = new TestDb();
        var (instructor, student, course, _) = await db.SeedCourseAsync();
        db.Context.Enrollments.Add(new Enrollment(student.Id, course.Id));
        await db.Context.SaveChangesAsync();

        var result = await new DeleteCourseCommandHandler(db.Context, FakeCurrentUser.As(instructor))
            .Handle(new DeleteCourseCommand(course.Id), CancellationToken.None);

        Assert.True(result.IsFailure);
        Assert.Equal("Conflict", result.Error.Code);
    }
}
