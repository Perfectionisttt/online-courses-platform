using OnlineCourses.Domain.Common;

namespace OnlineCourses.Domain.Entities;

/// <summary>
/// Marks one lesson as completed inside one enrollment. Un-completing a
/// lesson deletes the row, so existence of the row == completed.
/// Unique per (EnrollmentId, LessonId).
/// </summary>
public sealed class LessonProgress : BaseEntity
{
    private LessonProgress() { } // EF Core

    public LessonProgress(Guid enrollmentId, Guid lessonId)
    {
        EnrollmentId = enrollmentId;
        LessonId = lessonId;
        CompletedAtUtc = DateTime.UtcNow;
    }

    public Guid EnrollmentId { get; private set; }
    public Guid LessonId { get; private set; }
    public DateTime CompletedAtUtc { get; private set; }

    public Enrollment? Enrollment { get; private set; }
    public Lesson? Lesson { get; private set; }
}
