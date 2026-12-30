using OnlineCourses.Domain.Common;

namespace OnlineCourses.Domain.Entities;

/// <summary>A chapter inside a course, grouping lessons in display order.</summary>
public sealed class Section : BaseEntity
{
    private Section() { } // EF Core

    public Section(Guid courseId, string title, int order)
    {
        CourseId = courseId;
        Title = title.Trim();
        Order = order;
    }

    public Guid CourseId { get; private set; }
    public string Title { get; private set; } = string.Empty;
    public int Order { get; private set; }

    public Course? Course { get; private set; }
    public ICollection<Lesson> Lessons { get; private set; } = new List<Lesson>();

    public void Update(string title, int order)
    {
        Title = title.Trim();
        Order = order;
        MarkUpdated();
    }
}
