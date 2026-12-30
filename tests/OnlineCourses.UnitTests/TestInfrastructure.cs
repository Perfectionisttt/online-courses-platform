using Microsoft.EntityFrameworkCore;
using OnlineCourses.Application.Common.Interfaces;
using OnlineCourses.Domain.Entities;
using OnlineCourses.Domain.Enums;
using OnlineCourses.Infrastructure.Persistence;
using OnlineCourses.Infrastructure.Security;

namespace OnlineCourses.UnitTests;

/// <summary>Shared fixtures: an isolated InMemory database per test.</summary>
public sealed class TestDb : IDisposable
{
    public ApplicationDbContext Context { get; }
    public Pbkdf2PasswordHasher PasswordHasher { get; } = new();

    public TestDb()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase($"courses-tests-{Guid.NewGuid()}")
            .Options;
        Context = new ApplicationDbContext(options);
        Context.Database.EnsureCreated();
    }

    /// <summary>
    /// Category + instructor + student + a published course with
    /// 2 sections x 2 lessons (4 lessons total).
    /// </summary>
    public async Task<(User Instructor, User Student, Course Course, List<Lesson> Lessons)>
        SeedCourseAsync(bool publish = true)
    {
        var category = new Category("Programming", null);
        var instructor = new User("instructor@test.local", PasswordHasher.Hash("Instructor123!"),
            "Test Instructor", UserRole.Instructor);
        var student = new User("student@test.local", PasswordHasher.Hash("Student123!"),
            "Test Student", UserRole.Student);
        var course = new Course("Test Course", "A course for tests", 19.99m,
            CourseLevel.Beginner, null, instructor.Id, category.Id);
        if (publish) course.Publish();

        var lessons = new List<Lesson>();
        Context.AddRange(category, instructor, student, course);
        for (var s = 1; s <= 2; s++)
        {
            var section = new Section(course.Id, $"Section {s}", s);
            Context.Sections.Add(section);
            for (var l = 1; l <= 2; l++)
            {
                var lesson = new Lesson(section.Id, $"Lesson {s}.{l}",
                    "https://www.youtube.com/embed/dQw4w9WgXcQ", 10, l, isPreview: s == 1 && l == 1);
                Context.Lessons.Add(lesson);
                lessons.Add(lesson);
            }
        }
        await Context.SaveChangesAsync();
        return (instructor, student, course, lessons);
    }

    public void Dispose() => Context.Dispose();
}

public sealed class FakeCurrentUser(Guid? userId, UserRole? role) : ICurrentUserService
{
    public Guid? UserId { get; } = userId;
    public string? Email => "test@test.local";
    public UserRole? Role { get; } = role;
    public bool IsAuthenticated => UserId is not null;

    public static FakeCurrentUser Anonymous => new(null, null);
    public static FakeCurrentUser As(User user) => new(user.Id, user.Role);
}

public sealed class FakeJwtTokenGenerator : IJwtTokenGenerator
{
    public string GenerateToken(User user) => "fake-token";
}
