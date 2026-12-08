using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Application.Common.Users;

namespace ExpenseTracker.Application.Features.Users.LookupUser
{
    public sealed record LookupUserQuery(string Email);

    /// <summary>
    /// Finds a registered user by exact email so they can be added to a group.
    /// Exact match only (no partial search) to avoid exposing the user list.
    /// </summary>
    public sealed class LookupUserHandler
    {
        private readonly IUserRepository _userRepository;

        public LookupUserHandler(IUserRepository userRepository)
        {
            _userRepository = userRepository;
        }

        public async Task<UserSummary> HandleAsync(
            LookupUserQuery query,
            CancellationToken cancellationToken = default)
        {
            var email = (query.Email ?? string.Empty).Trim().ToLowerInvariant();

            if (email.Length == 0)
                throw new ValidationException(new Dictionary<string, string[]>
                {
                    ["email"] = ["Email is required."]
                });

            var user = await _userRepository.GetByEmailAsync(email, cancellationToken)
                ?? throw new NotFoundException($"No registered user has the email '{email}'.");

            return new UserSummary(user.Id, user.Name, user.Email);
        }
    }
}
