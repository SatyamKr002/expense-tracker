using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Application.Features.Authentication.Common;
using ExpenseTracker.Domain.Entities;
using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Authentication.Register
{
    public sealed class RegisterHandler
    {
        private readonly IUserRepository _userRepository;
        private readonly IPasswordHasher _passwordHasher;
        private readonly AuthSessionIssuer _sessionIssuer;
        private readonly IUnitOfWork _unitOfWork;

        public RegisterHandler(
            IUserRepository userRepository,
            IPasswordHasher passwordHasher,
            AuthSessionIssuer sessionIssuer,
            IUnitOfWork unitOfWork)
        {
            _userRepository = userRepository;
            _passwordHasher = passwordHasher;
            _sessionIssuer = sessionIssuer;
            _unitOfWork = unitOfWork;
        }

        public async Task<AuthResult> HandleAsync(
            RegisterCommand command,
            CancellationToken cancellationToken = default)
        {
            // Same normalization the User entity applies, so the duplicate
            // check compares like with like. A unique index on Email backs
            // this up against concurrent sign-ups.
            var email = command.Email.Trim().ToLowerInvariant();

            var existingUser =
                await _userRepository.GetByEmailAsync(
                    email,
                    cancellationToken);

            if (existingUser is not null)
            {
                throw new ConflictException(
                    "A user with this email already exists.");
            }

            var passwordHash =
                _passwordHasher.Hash(command.Password);

            var user = new User(
                command.Name,
                email,
                passwordHash);

            await _userRepository.AddAsync(
                user,
                cancellationToken);

            var (result, _) = await _sessionIssuer.IssueAsync(
                user,
                DateTime.UtcNow,
                cancellationToken);

            // User and refresh token are saved together.
            await _unitOfWork.SaveChangesAsync(cancellationToken);

            return result;
        }
    }
}
