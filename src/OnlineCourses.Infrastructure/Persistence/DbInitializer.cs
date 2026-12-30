using Microsoft.EntityFrameworkCore;
using OnlineCourses.Application.Common.Interfaces;
using OnlineCourses.Domain.Entities;
using OnlineCourses.Domain.Enums;

namespace OnlineCourses.Infrastructure.Persistence;

/// <summary>
/// Idempotent seed data: admin/instructor/student accounts, categories and a
/// small realistic catalog (6 published courses + 1 draft), so the API and
/// frontend are usable immediately after first run.
/// Lesson videos are placeholder YouTube embeds; thumbnails use picsum seeds.
/// </summary>
public static class DbInitializer
{
    public const string AdminEmail = "admin@courses.local";
    public const string AdminPassword = "Admin123!";
    public const string InstructorPassword = "Instructor123!";
    public const string StudentPassword = "Student123!";

    // Placeholder embed ids (well-known public videos) — replace per lesson in real content.
    private static readonly string[] VideoIds =
        ["dQw4w9WgXcQ", "aqz-KE-bpKQ", "eKFTSSKCzWA", "LXb3EKWsInQ", "jfKfPfyJRdk", "5qap5aO4i9A"];

    private sealed record SeedCourse(
        string Title, string Description, decimal Price, CourseLevel Level, string Slug,
        string Category, int Instructor, bool Published,
        (string Section, string[] Lessons)[] Sections);

    public static async Task SeedAsync(
        ApplicationDbContext db,
        IPasswordHasher passwordHasher,
        CancellationToken cancellationToken = default)
    {
        // ---- users ------------------------------------------------------
        var users = new[]
        {
            (AdminEmail, AdminPassword, "Platform Admin", UserRole.Admin),
            ("instructor1@courses.local", InstructorPassword, "Ahmed Samy", UserRole.Instructor),
            ("instructor2@courses.local", InstructorPassword, "Sara Nabil", UserRole.Instructor),
            ("student@courses.local", StudentPassword, "Omar Khaled", UserRole.Student),
            ("student2@courses.local", StudentPassword, "Mona Adel", UserRole.Student),
            ("student3@courses.local", StudentPassword, "Youssef Tarek", UserRole.Student)
        };
        foreach (var (email, password, name, role) in users)
        {
            if (!await db.Users.AnyAsync(u => u.Email == email, cancellationToken))
                db.Users.Add(new User(email, passwordHasher.Hash(password), name, role));
        }

        // ---- categories -------------------------------------------------
        var categories = new[]
        {
            ("Programming", "Languages, fundamentals and software engineering"),
            ("Web Development", "Frontend, backend and full-stack web"),
            ("Data Science", "Data analysis, ML and statistics"),
            ("Design", "UI/UX and visual design"),
            ("Business", "Entrepreneurship, marketing and management")
        };
        foreach (var (name, description) in categories)
        {
            if (!await db.Categories.AnyAsync(c => c.Name == name, cancellationToken))
                db.Categories.Add(new Category(name, description));
        }
        await db.SaveChangesAsync(cancellationToken);

        if (await db.Courses.AnyAsync(cancellationToken))
            return; // catalog already seeded

        // Look users up by exact email: ordering by email would put
        // "student2@..." before "student@..." and scramble the seed below.
        var instructors = new[]
        {
            await db.Users.FirstAsync(u => u.Email == "instructor1@courses.local", cancellationToken),
            await db.Users.FirstAsync(u => u.Email == "instructor2@courses.local", cancellationToken)
        };
        var categoryByName = await db.Categories.ToDictionaryAsync(c => c.Name, cancellationToken);

        var seedCourses = new[]
        {
            new SeedCourse("ASP.NET Core Web API from Zero to Hero",
                "Build production REST APIs with ASP.NET Core: routing, EF Core, JWT auth, validation and deployment.",
                49.99m, CourseLevel.Intermediate, "aspnet-core-api", "Web Development", 0, true,
                [
                    ("Getting Started", ["Course roadmap and setup", "Your first Web API project", "Routing and controllers"]),
                    ("Data and Auth", ["EF Core and migrations", "JWT authentication", "Validation and error handling"]),
                    ("Going Live", ["Logging and health checks", "Deploying to the cloud"])
                ]),
            new SeedCourse("Angular from Zero",
                "Learn Angular step by step: components, services, routing, forms and talking to a real API.",
                39.99m, CourseLevel.Beginner, "angular-zero", "Web Development", 1, true,
                [
                    ("Angular Basics", ["Why Angular and setup", "Components and templates", "Data binding"]),
                    ("Building the App", ["Services and dependency injection", "Routing and guards", "Reactive forms"]),
                    ("Real-World Angular", ["HTTP and interceptors", "State management basics", "Build and deploy"])
                ]),
            new SeedCourse("C# Fundamentals",
                "Master C# from scratch: types, OOP, LINQ, async/await and clean code habits.",
                0m, CourseLevel.Beginner, "csharp-fundamentals", "Programming", 0, true,
                [
                    ("Language Basics", ["Variables and types", "Control flow", "Methods and parameters"]),
                    ("Object-Oriented C#", ["Classes and inheritance", "Interfaces and polymorphism", "Generics"]),
                    ("Modern C#", ["LINQ in practice", "Async and await", "Records and pattern matching"])
                ]),
            new SeedCourse("SQL Server Essentials",
                "Design databases and write fast queries: tables, joins, indexes, views and stored procedures.",
                29.99m, CourseLevel.Beginner, "sql-server", "Programming", 1, true,
                [
                    ("Database Design", ["Tables and keys", "Normalization", "Relationships"]),
                    ("Querying Data", ["SELECT and filtering", "Joins explained", "Grouping and aggregation"]),
                    ("Performance", ["Indexes that help", "Views and stored procedures"])
                ]),
            new SeedCourse("Clean Architecture in .NET",
                "Structure real .NET apps with Clean Architecture and CQRS: layers, MediatR, FluentValidation and testing.",
                59.99m, CourseLevel.Advanced, "clean-architecture", "Programming", 0, true,
                [
                    ("The Big Picture", ["Why architecture matters", "Layers and dependencies"]),
                    ("CQRS in Practice", ["Commands, queries and MediatR", "Validation pipeline", "Result pattern"]),
                    ("Quality", ["Unit testing handlers", "Refactoring a messy API"])
                ]),
            new SeedCourse("Python for Data Science",
                "Analyze data with Python: NumPy, pandas, visualization and your first machine-learning model.",
                44.99m, CourseLevel.Intermediate, "python-data-science", "Data Science", 1, true,
                [
                    ("Python Refresher", ["Setup and notebooks", "Data structures refresher"]),
                    ("Working with Data", ["NumPy essentials", "pandas DataFrames", "Cleaning messy data"]),
                    ("Insights and ML", ["Charts that tell a story", "Your first ML model"])
                ]),
            new SeedCourse("UI Design Basics (Coming Soon)",
                "Draft course: design principles, typography and Figma workflows. Not published yet.",
                24.99m, CourseLevel.Beginner, "ui-design-basics", "Design", 1, false,
                [
                    ("Design Principles", ["Layout and spacing", "Color and typography"])
                ])
        };

        var created = new List<Course>();
        var videoIndex = 0;
        foreach (var seed in seedCourses)
        {
            var course = new Course(seed.Title, seed.Description, seed.Price, seed.Level,
                $"https://picsum.photos/seed/{seed.Slug}/640/360",
                instructors[seed.Instructor].Id, categoryByName[seed.Category].Id);
            if (seed.Published) course.Publish();
            db.Courses.Add(course);
            created.Add(course);

            for (var s = 0; s < seed.Sections.Length; s++)
            {
                var (sectionTitle, lessonTitles) = seed.Sections[s];
                var section = new Section(course.Id, sectionTitle, s + 1);
                db.Sections.Add(section);
                for (var l = 0; l < lessonTitles.Length; l++)
                {
                    var videoId = VideoIds[videoIndex++ % VideoIds.Length];
                    db.Lessons.Add(new Lesson(section.Id, lessonTitles[l],
                        $"https://www.youtube.com/embed/{videoId}",
                        durationMinutes: 8 + ((s * 3 + l * 5) % 18),
                        order: l + 1,
                        isPreview: s == 0 && l == 0));
                }
            }
        }
        await db.SaveChangesAsync(cancellationToken);

        // ---- enrollments, progress and reviews --------------------------
        var students = new[]
        {
            await db.Users.FirstAsync(u => u.Email == "student@courses.local", cancellationToken),
            await db.Users.FirstAsync(u => u.Email == "student2@courses.local", cancellationToken),
            await db.Users.FirstAsync(u => u.Email == "student3@courses.local", cancellationToken)
        };
        var published = created.Where(c => c.Status == CourseStatus.Published).ToList();

        // Main student: enrolled in 2 courses, partial progress in both.
        var mainEnrollments = new List<Enrollment>();
        foreach (var course in new[] { published[0], published[2] })
        {
            var enrollment = new Enrollment(students[0].Id, course.Id);
            db.Enrollments.Add(enrollment);
            mainEnrollments.Add(enrollment);
        }
        // Extra students so reviews/ratings look real.
        db.Enrollments.Add(new Enrollment(students[1].Id, published[0].Id));
        db.Enrollments.Add(new Enrollment(students[1].Id, published[1].Id));
        db.Enrollments.Add(new Enrollment(students[2].Id, published[0].Id));
        db.Enrollments.Add(new Enrollment(students[2].Id, published[4].Id));
        await db.SaveChangesAsync(cancellationToken);

        // Complete the first 3 lessons of course 1 and first 2 of course 3.
        foreach (var (enrollment, take) in new[] { (mainEnrollments[0], 3), (mainEnrollments[1], 2) })
        {
            var lessonIds = await db.Lessons
                .Where(l => db.Sections.Any(s => s.Id == l.SectionId && s.CourseId == enrollment.CourseId))
                .OrderBy(l => l.CreatedAtUtc)
                .Select(l => l.Id).Take(take).ToListAsync(cancellationToken);
            foreach (var lessonId in lessonIds)
                db.LessonProgress.Add(new LessonProgress(enrollment.Id, lessonId));
        }

        db.Reviews.AddRange(
            new Review(students[0].Id, published[0].Id, 5, "Clear, practical and straight to the point. The JWT section alone is worth it."),
            new Review(students[1].Id, published[0].Id, 5, "Best ASP.NET Core course I have taken, everything is hands-on."),
            new Review(students[2].Id, published[0].Id, 4, "Very good course, would love more exercises at the end."),
            new Review(students[1].Id, published[1].Id, 5, "Angular finally clicks. Routing and forms are explained beautifully."),
            new Review(students[2].Id, published[4].Id, 5, "The CQRS pipeline part changed how I structure my projects."));
        await db.SaveChangesAsync(cancellationToken);
    }
}
