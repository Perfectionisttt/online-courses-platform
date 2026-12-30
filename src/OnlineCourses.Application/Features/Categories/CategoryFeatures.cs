using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;
using OnlineCourses.Application.Common.Interfaces;
using OnlineCourses.Domain.Common;
using OnlineCourses.Domain.Entities;

namespace OnlineCourses.Application.Features.Categories;

public sealed record CategoryDto(Guid Id, string Name, string? Description, int CoursesCount);

// ---------------------------------------------------------------- queries

public sealed record GetCategoriesQuery : IRequest<Result<IReadOnlyList<CategoryDto>>>;

public sealed class GetCategoriesQueryHandler(IApplicationDbContext db)
    : IRequestHandler<GetCategoriesQuery, Result<IReadOnlyList<CategoryDto>>>
{
    public async Task<Result<IReadOnlyList<CategoryDto>>> Handle(
        GetCategoriesQuery request, CancellationToken cancellationToken)
    {
        var categories = await db.Categories.AsNoTracking()
            .OrderBy(c => c.Name)
            .Select(c => new CategoryDto(c.Id, c.Name, c.Description, c.Courses.Count))
            .ToListAsync(cancellationToken);
        return Result.Success<IReadOnlyList<CategoryDto>>(categories);
    }
}

// ---------------------------------------------------------------- commands (Admin)

public sealed record CreateCategoryCommand(string Name, string? Description)
    : IRequest<Result<CategoryDto>>;

public sealed class CreateCategoryCommandValidator : AbstractValidator<CreateCategoryCommand>
{
    public CreateCategoryCommandValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Description).MaximumLength(500);
    }
}

public sealed class CreateCategoryCommandHandler(IApplicationDbContext db)
    : IRequestHandler<CreateCategoryCommand, Result<CategoryDto>>
{
    public async Task<Result<CategoryDto>> Handle(CreateCategoryCommand request, CancellationToken cancellationToken)
    {
        var name = request.Name.Trim();
        if (await db.Categories.AnyAsync(c => c.Name == name, cancellationToken))
            return Result.Failure<CategoryDto>(Error.Conflict("A category with this name already exists."));

        var category = new Category(name, request.Description);
        db.Categories.Add(category);
        await db.SaveChangesAsync(cancellationToken);
        return Result.Success(new CategoryDto(category.Id, category.Name, category.Description, 0));
    }
}

public sealed record UpdateCategoryCommand(Guid Id, string Name, string? Description)
    : IRequest<Result<CategoryDto>>;

public sealed class UpdateCategoryCommandValidator : AbstractValidator<UpdateCategoryCommand>
{
    public UpdateCategoryCommandValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Description).MaximumLength(500);
    }
}

public sealed class UpdateCategoryCommandHandler(IApplicationDbContext db)
    : IRequestHandler<UpdateCategoryCommand, Result<CategoryDto>>
{
    public async Task<Result<CategoryDto>> Handle(UpdateCategoryCommand request, CancellationToken cancellationToken)
    {
        var category = await db.Categories.FirstOrDefaultAsync(c => c.Id == request.Id, cancellationToken);
        if (category is null)
            return Result.Failure<CategoryDto>(Error.NotFound("Category not found."));

        var name = request.Name.Trim();
        if (await db.Categories.AnyAsync(c => c.Name == name && c.Id != request.Id, cancellationToken))
            return Result.Failure<CategoryDto>(Error.Conflict("A category with this name already exists."));

        category.Update(name, request.Description);
        await db.SaveChangesAsync(cancellationToken);
        var count = await db.Courses.CountAsync(c => c.CategoryId == category.Id, cancellationToken);
        return Result.Success(new CategoryDto(category.Id, category.Name, category.Description, count));
    }
}

public sealed record DeleteCategoryCommand(Guid Id) : IRequest<Result>;

public sealed class DeleteCategoryCommandHandler(IApplicationDbContext db)
    : IRequestHandler<DeleteCategoryCommand, Result>
{
    public async Task<Result> Handle(DeleteCategoryCommand request, CancellationToken cancellationToken)
    {
        var category = await db.Categories.FirstOrDefaultAsync(c => c.Id == request.Id, cancellationToken);
        if (category is null)
            return Result.Failure(Error.NotFound("Category not found."));

        if (await db.Courses.AnyAsync(c => c.CategoryId == request.Id, cancellationToken))
            return Result.Failure(Error.Conflict(
                "Category cannot be deleted while it still has courses. Move or delete those courses first."));

        db.Categories.Remove(category);
        await db.SaveChangesAsync(cancellationToken);
        return Result.Success();
    }
}
