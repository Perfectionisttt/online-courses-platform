using OnlineCourses.Domain.Common;

namespace OnlineCourses.Domain.Entities;

/// <summary>
/// Issued automatically when a student completes 100% of a course's lessons.
/// <see cref="Code"/> (e.g. OC-AB12CD34) is unique and publicly verifiable.
/// Unique per (StudentId, CourseId) — a certificate is never revoked, even if
/// the student later un-completes a lesson.
/// </summary>
public sealed class Certificate : BaseEntity
{
    private Certificate() { } // EF Core

    public Certificate(Guid studentId, Guid courseId, string code)
    {
        StudentId = studentId;
        CourseId = courseId;
        Code = code.Trim().ToUpperInvariant();
        IssuedAtUtc = DateTime.UtcNow;
    }

    public Guid StudentId { get; private set; }
    public Guid CourseId { get; private set; }
    public string Code { get; private set; } = string.Empty;
    public DateTime IssuedAtUtc { get; private set; }

    public User? Student { get; private set; }
    public Course? Course { get; private set; }
}
