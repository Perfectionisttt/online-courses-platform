namespace OnlineCourses.Application.Common.Exceptions;

/// <summary>Thrown by the validation pipeline behavior; mapped to HTTP 400 by the API.</summary>
public sealed class ValidationException : Exception
{
    public ValidationException(IEnumerable<FluentValidation.Results.ValidationFailure> failures)
        : base("One or more validation errors occurred.")
    {
        Errors = failures
            .GroupBy(f => f.PropertyName)
            .ToDictionary(g => g.Key, g => g.Select(f => f.ErrorMessage).ToArray());
    }

    public IReadOnlyDictionary<string, string[]> Errors { get; }
}
