using OnlineCourses.Application.Features.Auth;
using OnlineCourses.Application.Features.Enrollments;
using OnlineCourses.Application.Features.Reviews;
using OnlineCourses.Domain.Entities;
using OnlineCourses.Domain.Enums;

namespace OnlineCourses.UnitTests;

public sealed class ReviewAndAuthTests
{
    [Fact]
    public async Task Review_WhenNotEnrolled_IsForbidden()
    {
        using var db = new TestDb();
        var (_, student, course, _) = await db.SeedCourseAsync();
        var handler = new CreateReviewCommandHandler(db.Context, FakeCurrentUser.As(student));

        var result = await handler.Handle(
            new CreateReviewCommand(course.Id, 5, "Great!"), CancellationToken.None);

        Assert.True(result.IsFailure);
        Assert.Equal("Forbidden", result.Error.Code);
    }

    [Fact]
    public async Task Review_EnrolledStudent_Succeeds_ThenDuplicateIsConflict()
    {
        using var db = new TestDb();
        var (_, student, course, _) = await db.SeedCourseAsync();
        var currentUser = FakeCurrentUser.As(student);
        await new EnrollCommandHandler(db.Context, currentUser)
            .Handle(new EnrollCommand(course.Id), CancellationToken.None);
        var handler = new CreateReviewCommandHandler(db.Context, currentUser);

        var first = await handler.Handle(
            new CreateReviewCommand(course.Id, 5, "Great!"), CancellationToken.None);
        var second = await handler.Handle(
            new CreateReviewCommand(course.Id, 4, "Again"), CancellationToken.None);

        Assert.True(first.IsSuccess);
        Assert.Equal("Test Student", first.Value!.StudentName);
        Assert.True(second.IsFailure);
        Assert.Equal("Conflict", second.Error.Code);
    }

    [Fact]
    public async Task Register_AsAdmin_IsRejectedByValidator()
    {
        var validator = new RegisterCommandValidator();
        var result = await validator.ValidateAsync(
            new RegisterCommand("Eve", "eve@test.local", "Password123", "Admin"));

        Assert.False(result.IsValid);
    }

    [Fact]
    public async Task Register_ThenLogin_RoundTrips()
    {
        using var db = new TestDb();
        var register = new RegisterCommandHandler(
            db.Context, db.PasswordHasher, new FakeJwtTokenGenerator());
        var login = new LoginCommandHandler(
            db.Context, db.PasswordHasher, new FakeJwtTokenGenerator());

        var registered = await register.Handle(new RegisterCommand(
            "New Student", "new@test.local", "Password123", "Student"), CancellationToken.None);
        var loggedIn = await login.Handle(
            new LoginCommand("new@test.local", "Password123"), CancellationToken.None);
        var wrongPassword = await login.Handle(
            new LoginCommand("new@test.local", "Wrong123"), CancellationToken.None);

        Assert.True(registered.IsSuccess);
        Assert.Equal("Student", registered.Value!.Role);
        Assert.True(loggedIn.IsSuccess);
        Assert.True(wrongPassword.IsFailure);
        Assert.Equal("Unauthorized", wrongPassword.Error.Code);
    }
}
