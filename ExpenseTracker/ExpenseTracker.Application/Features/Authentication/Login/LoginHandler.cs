using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Authentication.Login
{
    public sealed class LoginHandler
    {
        private readonly IUserRepository _userRepository;
        private readonly IPasswordHasher _passwordHasher;
        private readonly ITokenProvider _tokenProvider;

        public LoginHandler(
            IUserRepository userRepository,
            IPasswordHasher passwordHasher,
            ITokenProvider tokenProvider)
        {
            _userRepository = userRepository;
            _passwordHasher = passwordHasher;
            _tokenProvider = tokenProvider;
        }

        public async Task<LoginResult> HandleAsync(
            LoginCommand command,
            CancellationToken cancellationToken = default)
        {
            var email = command.Email.Trim().ToLowerInvariant();

            var user =
                await _userRepository.GetByEmailAsync(
                    email,
                    cancellationToken);

            if (user is null ||
                !_passwordHasher.Verify(
                    command.Password,
                    user.PasswordHash))
            {
                throw new UnauthorizedAccessException(
                    "Invalid email or password.");
            }

            var token =
                _tokenProvider.Create(user);

            return new LoginResult(
                user.Id,
                user.Name,
                user.Email,
                token);
        }
    }
}
