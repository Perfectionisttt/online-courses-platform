using Microsoft.EntityFrameworkCore;
using OnlineCourses.Domain.Entities;

namespace OnlineCourses.Application.Common.Interfaces;

/// <summary>
/// Persistence abstraction used by handlers. The Infrastructure layer
/// implements it with EF Core; handlers never see a concrete provider.
/// </summary>
public interface IApplicationDbContext
{
    DbSet<User> Users { get; }
    DbSet<Category> Categories { get; }
    DbSet<Course> Courses { get; }
    DbSet<Section> Sections { get; }
    DbSet<Lesson> Lessons { get; }
    DbSet<Enrollment> Enrollments { get; }
    DbSet<LessonProgress> LessonProgress { get; }
    DbSet<Review> Reviews { get; }
    DbSet<Certificate> Certificates { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
