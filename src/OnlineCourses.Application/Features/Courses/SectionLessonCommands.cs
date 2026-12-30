using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;
using OnlineCourses.Application.Common.Interfaces;
using OnlineCourses.Domain.Common;
using OnlineCourses.Domain.Entities;

namespace OnlineCourses.Application.Features.Courses;

// ------------------------------------------------------------------ helpers

/// <summary>Loads a course and checks the caller may manage its content.</summary>
internal static class CourseAccess
{
    public static async Task<(Course? Course, Error? Error)> LoadManageableAsync(
        IApplicationDbContext db, ICurrentUserService currentUser, Guid courseId,
        CancellationToken cancellationToken)
    {
        var course = await db.Courses.FirstOrDefaultAsync(c => c.Id == courseId, cancellationToken);
        if (course is null) return (null, Error.NotFound("Course not found."));
        if (!CourseMapping.CanManage(course, currentUser))
            return (null, Error.Forbidden("You can only manage content of your own courses."));
        return (course, null);
    }
}

// ------------------------------------------------------------------ sections

public sealed record CreateSectionCommand(Guid CourseId, string Title, int Order)
    : IRequest<Result<SectionDto>>;

public sealed class CreateSectionCommandValidator : AbstractValidator<CreateSectionCommand>
{
    public CreateSectionCommandValidator()
    {
        RuleFor(x => x.Title).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Order).GreaterThanOrEqualTo(0);
    }
}

public sealed class CreateSectionCommandHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : IRequestHandler<CreateSectionCommand, Result<SectionDto>>
{
    public async Task<Result<SectionDto>> Handle(CreateSectionCommand request, CancellationToken cancellationToken)
    {
        var (_, error) = await CourseAccess.LoadManageableAsync(db, currentUser, request.CourseId, cancellationToken);
        if (error is not null) return Result.Failure<SectionDto>(error);

        var section = new Section(request.CourseId, request.Title, request.Order);
        db.Sections.Add(section);
        await db.SaveChangesAsync(cancellationToken);
        return Result.Success(new SectionDto(section.Id, section.Title, section.Order, []));
    }
}

public sealed record UpdateSectionCommand(Guid CourseId, Guid SectionId, string Title, int Order)
    : IRequest<Result<SectionDto>>;

public sealed class UpdateSectionCommandValidator : AbstractValidator<UpdateSectionCommand>
{
    public UpdateSectionCommandValidator()
    {
        RuleFor(x => x.Title).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Order).GreaterThanOrEqualTo(0);
    }
}

public sealed class UpdateSectionCommandHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : IRequestHandler<UpdateSectionCommand, Result<SectionDto>>
{
    public async Task<Result<SectionDto>> Handle(UpdateSectionCommand request, CancellationToken cancellationToken)
    {
        var (_, error) = await CourseAccess.LoadManageableAsync(db, currentUser, request.CourseId, cancellationToken);
        if (error is not null) return Result.Failure<SectionDto>(error);

        var section = await db.Sections.Include(s => s.Lessons)
            .FirstOrDefaultAsync(s => s.Id == request.SectionId && s.CourseId == request.CourseId, cancellationToken);
        if (section is null) return Result.Failure<SectionDto>(Error.NotFound("Section not found."));

        section.Update(request.Title, request.Order);
        await db.SaveChangesAsync(cancellationToken);
        return Result.Success(new SectionDto(section.Id, section.Title, section.Order,
            section.Lessons.OrderBy(l => l.Order).Select(CourseMapping.ToLesson).ToList()));
    }
}

public sealed record DeleteSectionCommand(Guid CourseId, Guid SectionId) : IRequest<Result>;

public sealed class DeleteSectionCommandHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : IRequestHandler<DeleteSectionCommand, Result>
{
    public async Task<Result> Handle(DeleteSectionCommand request, CancellationToken cancellationToken)
    {
        var (_, error) = await CourseAccess.LoadManageableAsync(db, currentUser, request.CourseId, cancellationToken);
        if (error is not null) return Result.Failure(error);

        var section = await db.Sections
            .FirstOrDefaultAsync(s => s.Id == request.SectionId && s.CourseId == request.CourseId, cancellationToken);
        if (section is null) return Result.Failure(Error.NotFound("Section not found."));

        db.Sections.Remove(section); // lessons (+ their progress rows) cascade
        await db.SaveChangesAsync(cancellationToken);
        return Result.Success();
    }
}

// ------------------------------------------------------------------ lessons

public sealed record CreateLessonCommand(
    Guid CourseId, Guid SectionId, string Title, string? VideoUrl,
    int DurationMinutes, int Order, bool IsPreview) : IRequest<Result<LessonDto>>;

public sealed class CreateLessonCommandValidator : AbstractValidator<CreateLessonCommand>
{
    public CreateLessonCommandValidator()
    {
        RuleFor(x => x.Title).NotEmpty().MaximumLength(200);
        RuleFor(x => x.VideoUrl).MaximumLength(1000);
        RuleFor(x => x.DurationMinutes).GreaterThanOrEqualTo(0);
        RuleFor(x => x.Order).GreaterThanOrEqualTo(0);
    }
}

public sealed class CreateLessonCommandHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : IRequestHandler<CreateLessonCommand, Result<LessonDto>>
{
    public async Task<Result<LessonDto>> Handle(CreateLessonCommand request, CancellationToken cancellationToken)
    {
        var (_, error) = await CourseAccess.LoadManageableAsync(db, currentUser, request.CourseId, cancellationToken);
        if (error is not null) return Result.Failure<LessonDto>(error);
        if (!await db.Sections.AnyAsync(
                s => s.Id == request.SectionId && s.CourseId == request.CourseId, cancellationToken))
            return Result.Failure<LessonDto>(Error.NotFound("Section not found."));

        var lesson = new Lesson(request.SectionId, request.Title, request.VideoUrl,
            request.DurationMinutes, request.Order, request.IsPreview);
        db.Lessons.Add(lesson);
        await db.SaveChangesAsync(cancellationToken);
        return Result.Success(CourseMapping.ToLesson(lesson));
    }
}

public sealed record UpdateLessonCommand(
    Guid CourseId, Guid SectionId, Guid LessonId, string Title, string? VideoUrl,
    int DurationMinutes, int Order, bool IsPreview) : IRequest<Result<LessonDto>>;

public sealed class UpdateLessonCommandValidator : AbstractValidator<UpdateLessonCommand>
{
    public UpdateLessonCommandValidator()
    {
        RuleFor(x => x.Title).NotEmpty().MaximumLength(200);
        RuleFor(x => x.VideoUrl).MaximumLength(1000);
        RuleFor(x => x.DurationMinutes).GreaterThanOrEqualTo(0);
        RuleFor(x => x.Order).GreaterThanOrEqualTo(0);
    }
}

public sealed class UpdateLessonCommandHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : IRequestHandler<UpdateLessonCommand, Result<LessonDto>>
{
    public async Task<Result<LessonDto>> Handle(UpdateLessonCommand request, CancellationToken cancellationToken)
    {
        var (_, error) = await CourseAccess.LoadManageableAsync(db, currentUser, request.CourseId, cancellationToken);
        if (error is not null) return Result.Failure<LessonDto>(error);

        var lesson = await db.Lessons.FirstOrDefaultAsync(l => l.Id == request.LessonId
            && l.SectionId == request.SectionId
            && db.Sections.Any(s => s.Id == request.SectionId && s.CourseId == request.CourseId),
            cancellationToken);
        if (lesson is null) return Result.Failure<LessonDto>(Error.NotFound("Lesson not found."));

        lesson.Update(request.Title, request.VideoUrl, request.DurationMinutes,
            request.Order, request.IsPreview);
        await db.SaveChangesAsync(cancellationToken);
        return Result.Success(CourseMapping.ToLesson(lesson));
    }
}

public sealed record DeleteLessonCommand(Guid CourseId, Guid SectionId, Guid LessonId)
    : IRequest<Result>;

public sealed class DeleteLessonCommandHandler(IApplicationDbContext db, ICurrentUserService currentUser)
    : IRequestHandler<DeleteLessonCommand, Result>
{
    public async Task<Result> Handle(DeleteLessonCommand request, CancellationToken cancellationToken)
    {
        var (_, error) = await CourseAccess.LoadManageableAsync(db, currentUser, request.CourseId, cancellationToken);
        if (error is not null) return Result.Failure(error);

        var lesson = await db.Lessons.FirstOrDefaultAsync(l => l.Id == request.LessonId
            && l.SectionId == request.SectionId
            && db.Sections.Any(s => s.Id == request.SectionId && s.CourseId == request.CourseId),
            cancellationToken);
        if (lesson is null) return Result.Failure(Error.NotFound("Lesson not found."));

        db.Lessons.Remove(lesson); // progress rows cascade
        await db.SaveChangesAsync(cancellationToken);
        return Result.Success();
    }
}
