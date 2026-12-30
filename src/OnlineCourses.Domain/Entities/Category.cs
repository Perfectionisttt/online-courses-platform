using OnlineCourses.Domain.Common;

namespace OnlineCourses.Domain.Entities;

/// <summary>A course category (e.g. Programming, Design).</summary>
public sealed class Category : BaseEntity
{
    private Category() { } // EF Core

    public Category(string name, string? description)
    {
        Name = name.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
    }

    public string Name { get; private set; } = string.Empty;
    public string? Description { get; private set; }

    public ICollection<Course> Courses { get; private set; } = new List<Course>();

    public void Update(string name, string? description)
    {
        Name = name.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        MarkUpdated();
    }
}
