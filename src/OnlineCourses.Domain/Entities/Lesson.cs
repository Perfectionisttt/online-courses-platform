using OnlineCourses.Domain.Common;

namespace OnlineCourses.Domain.Entities;

/// <summary>A single video lesson. Preview lessons are watchable before enrolling.</summary>
public sealed class Lesson : BaseEntity
{
    private Lesson() { } // EF Core

    public Lesson(Guid sectionId, string title, string? videoUrl, int durationMinutes, int order, bool isPreview)
    {
        if (durationMinutes < 0) throw new DomainException("Lesson duration cannot be negative.");
        SectionId = sectionId;
        Title = title.Trim();
        VideoUrl = string.IsNullOrWhiteSpace(videoUrl) ? null : videoUrl.Trim();
        DurationMinutes = durationMinutes;
        Order = order;
        IsPreview = isPreview;
    }

    public Guid SectionId { get; private set; }
    public string Title { get; private set; } = string.Empty;
    public string? VideoUrl { get; private set; }
    public int DurationMinutes { get; private set; }
    public int Order { get; private set; }
    public bool IsPreview { get; private set; }

    public Section? Section { get; private set; }
    public ICollection<LessonProgress> Progress { get; private set; } = new List<LessonProgress>();

    public void Update(string title, string? videoUrl, int durationMinutes, int order, bool isPreview)
    {
        if (durationMinutes < 0) throw new DomainException("Lesson duration cannot be negative.");
        Title = title.Trim();
        VideoUrl = string.IsNullOrWhiteSpace(videoUrl) ? null : videoUrl.Trim();
        DurationMinutes = durationMinutes;
        Order = order;
        IsPreview = isPreview;
        MarkUpdated();
    }
}
