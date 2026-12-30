namespace OnlineCourses.Domain.Common;

/// <summary>Thrown when a domain invariant is violated (a programming/business-rule bug, not user input).</summary>
public sealed class DomainException(string message) : Exception(message);
