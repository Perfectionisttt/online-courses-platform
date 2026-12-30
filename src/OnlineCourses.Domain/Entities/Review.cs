using OnlineCourses.Domain.Common;

namespace OnlineCourses.Domain.Entities;

/// <summary>
/// A student's 1-5 star review of a course. Only enrolled students may
/// review, once per course (unique per StudentId + CourseId).
/// </summary>
public sealed class Review : BaseEntity
{
    private Review() { } // EF Core

    public Review(Guid studentId, Guid courseId, int rating, string? comment)
    {
        if (rating is < 1 or > 5) throw new DomainException("Rating must be between 1 and 5.");
        StudentId = studentId;
        CourseId = courseId;
        Rating = rating;
        Comment = string.IsNullOrWhiteSpace(comment) ? null : comment.Trim();
    }

    public Guid StudentId { get; private set; }
    public Guid CourseId { get; private set; }
    public int Rating { get; private set; }
    public string? Comment { get; private set; }

    public User? Student { get; private set; }
    public Course? Course { get; private set; }
}
