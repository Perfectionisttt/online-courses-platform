using OnlineCourses.Domain.Common;

namespace OnlineCourses.Domain.Entities;

/// <summary>
/// A student's enrollment in a course. There is no payment step in this
/// version: enrolling is immediate (see README "Design decisions").
/// Unique per (StudentId, CourseId).
/// </summary>
public sealed class Enrollment : BaseEntity
{
    private Enrollment() { } // EF Core

    public Enrollment(Guid studentId, Guid courseId)
    {
        StudentId = studentId;
        CourseId = courseId;
        EnrolledAtUtc = DateTime.UtcNow;
    }

    public Guid StudentId { get; private set; }
    public Guid CourseId { get; private set; }
    public DateTime EnrolledAtUtc { get; private set; }

    public User? Student { get; private set; }
    public Course? Course { get; private set; }
    public ICollection<LessonProgress> Progress { get; private set; } = new List<LessonProgress>();
}
