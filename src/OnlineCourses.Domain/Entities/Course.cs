using OnlineCourses.Domain.Common;
using OnlineCourses.Domain.Enums;

namespace OnlineCourses.Domain.Entities;

/// <summary>
/// A course owned by one instructor. New courses start as Draft; only
/// Published courses are visible to the public and to students.
/// </summary>
public sealed class Course : BaseEntity
{
    private Course() { } // EF Core

    public Course(string title, string description, decimal price, CourseLevel level,
        string? thumbnailUrl, Guid instructorId, Guid categoryId)
    {
        if (price < 0) throw new DomainException("Course price cannot be negative.");
        Title = title.Trim();
        Description = description.Trim();
        Price = price;
        Level = level;
        ThumbnailUrl = string.IsNullOrWhiteSpace(thumbnailUrl) ? null : thumbnailUrl.Trim();
        InstructorId = instructorId;
        CategoryId = categoryId;
        Status = CourseStatus.Draft;
    }

    public string Title { get; private set; } = string.Empty;
    public string Description { get; private set; } = string.Empty;
    public decimal Price { get; private set; }
    public CourseLevel Level { get; private set; }
    public string? ThumbnailUrl { get; private set; }
    public CourseStatus Status { get; private set; }
    public Guid InstructorId { get; private set; }
    public Guid CategoryId { get; private set; }

    public User? Instructor { get; private set; }
    public Category? Category { get; private set; }
    public ICollection<Section> Sections { get; private set; } = new List<Section>();
    public ICollection<Enrollment> Enrollments { get; private set; } = new List<Enrollment>();
    public ICollection<Review> Reviews { get; private set; } = new List<Review>();

    public void Update(string title, string description, decimal price, CourseLevel level,
        string? thumbnailUrl, Guid categoryId)
    {
        if (price < 0) throw new DomainException("Course price cannot be negative.");
        Title = title.Trim();
        Description = description.Trim();
        Price = price;
        Level = level;
        ThumbnailUrl = string.IsNullOrWhiteSpace(thumbnailUrl) ? null : thumbnailUrl.Trim();
        CategoryId = categoryId;
        MarkUpdated();
    }

    public void Publish() { Status = CourseStatus.Published; MarkUpdated(); }
    public void Unpublish() { Status = CourseStatus.Draft; MarkUpdated(); }
}
