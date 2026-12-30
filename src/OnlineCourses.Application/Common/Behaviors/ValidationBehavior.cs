using OnlineCourses.Application.Common.Exceptions;
using FluentValidation;
using MediatR;

namespace OnlineCourses.Application.Common.Behaviors;

/// <summary>
/// MediatR pipeline behavior: runs every FluentValidation validator registered
/// for a request before its handler, so handlers can assume valid input.
/// </summary>
public sealed class ValidationBehavior<TRequest, TResponse>(
    IEnumerable<IValidator<TRequest>> validators)
    : IPipelineBehavior<TRequest, TResponse>
    where TRequest : notnull
{
    public async Task<TResponse> Handle(
        TRequest request,
        RequestHandlerDelegate<TResponse> next,
        CancellationToken cancellationToken)
    {
        if (!validators.Any())
            return await next(cancellationToken);

        var context = new ValidationContext<TRequest>(request);
        var results = await Task.WhenAll(
            validators.Select(v => v.ValidateAsync(context, cancellationToken)));
        var failures = results.SelectMany(r => r.Errors).Where(f => f is not null).ToList();

        if (failures.Count != 0)
            throw new Exceptions.ValidationException(failures);

        return await next(cancellationToken);
    }
}
