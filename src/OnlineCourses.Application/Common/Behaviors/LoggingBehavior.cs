using System.Diagnostics;
using MediatR;
using Microsoft.Extensions.Logging;

namespace OnlineCourses.Application.Common.Behaviors;

/// <summary>Logs every command/query with its duration; warns on slow requests.</summary>
public sealed class LoggingBehavior<TRequest, TResponse>(
    ILogger<LoggingBehavior<TRequest, TResponse>> logger)
    : IPipelineBehavior<TRequest, TResponse>
    where TRequest : notnull
{
    public async Task<TResponse> Handle(
        TRequest request,
        RequestHandlerDelegate<TResponse> next,
        CancellationToken cancellationToken)
    {
        var name = typeof(TRequest).Name;
        var stopwatch = Stopwatch.StartNew();
        logger.LogInformation("Handling {Request}", name);

        var response = await next(cancellationToken);

        stopwatch.Stop();
        if (stopwatch.ElapsedMilliseconds > 500)
            logger.LogWarning("Slow request {Request} took {Elapsed} ms", name, stopwatch.ElapsedMilliseconds);
        else
            logger.LogInformation("Handled {Request} in {Elapsed} ms", name, stopwatch.ElapsedMilliseconds);

        return response;
    }
}
