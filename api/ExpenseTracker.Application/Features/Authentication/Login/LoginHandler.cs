using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Features.Authentication.Common;

namespace ExpenseTracker.Application.Features.Authentication.Login
{
    public sealed class LoginHandler
    {
        private readonly IUserRepository _userRepository;
        private readonly IPasswordHasher _passwordHasher;
        private readonly AuthSessionIssuer _sessionIssuer;
        private readonly IUnitOfWork _unitOfWork;

        public LoginHandler(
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

            var (result, _) = await _sessionIssuer.IssueAsync(
                user,
                DateTime.UtcNow,
                cancellationToken);

            await _unitOfWork.SaveChangesAsync(cancellationToken);

            return result;
        }
    }
}
