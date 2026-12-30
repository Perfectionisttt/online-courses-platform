using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;
using OnlineCourses.Application.Common.Interfaces;
using OnlineCourses.Domain.Common;
using OnlineCourses.Domain.Entities;
using OnlineCourses.Domain.Enums;

namespace OnlineCourses.Application.Features.Auth;

/// <summary>
/// Self-registration as Student or Instructor. Admin accounts are seeded /
/// created out of band, never self-registered.
/// </summary>
public sealed record RegisterCommand(
    string FullName,
    string Email,
    string Password,
    string Role) : IRequest<Result<AuthResponseDto>>;

public sealed class RegisterCommandValidator : AbstractValidator<RegisterCommand>
{
    public RegisterCommandValidator()
    {
        RuleFor(x => x.FullName).NotEmpty().MaximumLength(150);
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(256);
        RuleFor(x => x.Password).NotEmpty().MinimumLength(8)
            .Matches("[A-Z]").WithMessage("Password must contain an uppercase letter.")
            .Matches("[a-z]").WithMessage("Password must contain a lowercase letter.")
            .Matches("[0-9]").WithMessage("Password must contain a digit.");
        RuleFor(x => x.Role).NotEmpty()
            .Must(r => r is "Student" or "Instructor")
            .WithMessage("Role must be 'Student' or 'Instructor'.");
    }
}

public sealed class RegisterCommandHandler(
    IApplicationDbContext db,
    IPasswordHasher passwordHasher,
    IJwtTokenGenerator tokenGenerator)
    : IRequestHandler<RegisterCommand, Result<AuthResponseDto>>
{
    public async Task<Result<AuthResponseDto>> Handle(RegisterCommand request, CancellationToken cancellationToken)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        if (await db.Users.AnyAsync(u => u.Email == email, cancellationToken))
            return Result.Failure<AuthResponseDto>(Error.Conflict("An account with this email already exists."));

        var role = Enum.Parse<UserRole>(request.Role);
        var user = new User(email, passwordHasher.Hash(request.Password), request.FullName, role);
        db.Users.Add(user);
        await db.SaveChangesAsync(cancellationToken);

        return Result.Success(new AuthResponseDto(
            user.Id, user.Email, user.FullName, user.Role.ToString(), tokenGenerator.GenerateToken(user)));
    }
}
