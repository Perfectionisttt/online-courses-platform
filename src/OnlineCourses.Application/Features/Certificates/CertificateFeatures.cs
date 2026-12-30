using MediatR;
using Microsoft.EntityFrameworkCore;
using OnlineCourses.Application.Common.Interfaces;
using OnlineCourses.Domain.Common;

namespace OnlineCourses.Application.Features.Certificates;

public sealed record CertificateDto(
    Guid Id, Guid CourseId, string CourseTitle, string Code,
    DateTime IssuedAtUtc, string StudentName);

public sealed record CertificateVerificationDto(
    string Code, string StudentName, string CourseTitle, DateTime IssuedAtUtc, bool Valid);

public sealed record GetMyCertificatesQuery : IRequest<Result<IReadOnlyList<CertificateDto>>>;

public sealed class GetMyCertificatesQueryHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : IRequestHandler<GetMyCertificatesQuery, Result<IReadOnlyList<CertificateDto>>>
{
    public async Task<Result<IReadOnlyList<CertificateDto>>> Handle(
        GetMyCertificatesQuery request, CancellationToken cancellationToken)
    {
        if (currentUser.UserId is not { } studentId)
            return Result.Failure<IReadOnlyList<CertificateDto>>(Error.Unauthorized("Not authenticated."));

        var certificates = await db.Certificates.AsNoTracking()
            .Where(c => c.StudentId == studentId)
            .OrderByDescending(c => c.IssuedAtUtc)
            .Select(c => new CertificateDto(c.Id, c.CourseId, c.Course!.Title, c.Code,
                c.IssuedAtUtc, c.Student!.FullName))
            .ToListAsync(cancellationToken);
        return Result.Success<IReadOnlyList<CertificateDto>>(certificates);
    }
}

/// <summary>Public verification by code (anyone with the code can check it).</summary>
public sealed record VerifyCertificateQuery(string Code)
    : IRequest<Result<CertificateVerificationDto>>;

public sealed class VerifyCertificateQueryHandler(IApplicationDbContext db)
    : IRequestHandler<VerifyCertificateQuery, Result<CertificateVerificationDto>>
{
    public async Task<Result<CertificateVerificationDto>> Handle(
        VerifyCertificateQuery request, CancellationToken cancellationToken)
    {
        var code = request.Code.Trim().ToUpperInvariant();
        var certificate = await db.Certificates.AsNoTracking()
            .Include(c => c.Student).Include(c => c.Course)
            .FirstOrDefaultAsync(c => c.Code == code, cancellationToken);
        if (certificate is null)
            return Result.Failure<CertificateVerificationDto>(
                Error.NotFound("No certificate found with this code."));

        return Result.Success(new CertificateVerificationDto(
            certificate.Code, certificate.Student!.FullName, certificate.Course!.Title,
            certificate.IssuedAtUtc, Valid: true));
    }
}
