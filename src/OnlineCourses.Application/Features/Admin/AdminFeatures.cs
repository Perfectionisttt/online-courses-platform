using MediatR;
using Microsoft.EntityFrameworkCore;
using OnlineCourses.Application.Common.Interfaces;
using OnlineCourses.Domain.Common;
using OnlineCourses.Domain.Enums;

namespace OnlineCourses.Application.Features.Admin;

public sealed record AdminStatsDto(
    int TotalUsers, int TotalStudents, int TotalInstructors,
    int TotalCourses, int PublishedCourses, int TotalEnrollments, decimal TotalRevenue);

public sealed record GetAdminStatsQuery : IRequest<Result<AdminStatsDto>>;

public sealed class GetAdminStatsQueryHandler(IApplicationDbContext db)
    : IRequestHandler<GetAdminStatsQuery, Result<AdminStatsDto>>
{
    public async Task<Result<AdminStatsDto>> Handle(
        GetAdminStatsQuery request, CancellationToken cancellationToken)
    {
        // Revenue is notional until a payment provider is integrated:
        // sum of course prices over all enrollments.
        var revenue = await db.Enrollments.AsNoTracking()
            .Select(e => e.Course!.Price)
            .ToListAsync(cancellationToken);

        return Result.Success(new AdminStatsDto(
            TotalUsers: await db.Users.CountAsync(cancellationToken),
            TotalStudents: await db.Users.CountAsync(u => u.Role == UserRole.Student, cancellationToken),
            TotalInstructors: await db.Users.CountAsync(u => u.Role == UserRole.Instructor, cancellationToken),
            TotalCourses: await db.Courses.CountAsync(cancellationToken),
            PublishedCourses: await db.Courses.CountAsync(
                c => c.Status == CourseStatus.Published, cancellationToken),
            TotalEnrollments: revenue.Count,
            TotalRevenue: revenue.Sum()));
    }
}
