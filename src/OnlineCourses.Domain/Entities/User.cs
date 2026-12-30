using OnlineCourses.Domain.Common;
using OnlineCourses.Domain.Enums;

namespace OnlineCourses.Domain.Entities;

/// <summary>Login account. A user has exactly one role (Admin / Instructor / Student).</summary>
public sealed class User : BaseEntity
{
    private User() { } // EF Core

    public User(string email, string passwordHash, string fullName, UserRole role)
    {
        Email = email.Trim().ToLowerInvariant();
        PasswordHash = passwordHash;
        FullName = fullName.Trim();
        Role = role;
    }

    public string Email { get; private set; } = string.Empty;
    public string PasswordHash { get; private set; } = string.Empty;
    public string FullName { get; private set; } = string.Empty;
    public UserRole Role { get; private set; }
    public bool IsActive { get; private set; } = true;

    public ICollection<Course> Courses { get; private set; } = new List<Course>();
    public ICollection<Enrollment> Enrollments { get; private set; } = new List<Enrollment>();
}
