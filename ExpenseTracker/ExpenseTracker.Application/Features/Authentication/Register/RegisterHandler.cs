using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;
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
        private readonly ITokenProvider _tokenProvider;
        private readonly IUnitOfWork _unitOfWork;

        public RegisterHandler(
            IUserRepository userRepository,
            IPasswordHasher passwordHasher,
            ITokenProvider tokenProvider,
            IUnitOfWork unitOfWork)
        {
            _userRepository = userRepository;
            _passwordHasher = passwordHasher;
            _tokenProvider = tokenProvider;
            _unitOfWork = unitOfWork;
        }

        public async Task<RegisterResult> HandleAsync(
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

            await _unitOfWork.SaveChangesAsync(cancellationToken);

            var token = _tokenProvider.Create(user);

            return new RegisterResult(
                user.Id,
                user.Name,
                user.Email,
                token);
        }
    }
}
