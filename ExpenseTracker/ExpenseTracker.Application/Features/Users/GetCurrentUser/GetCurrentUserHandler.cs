using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Application.Common.Users;

namespace ExpenseTracker.Application.Features.Users.GetCurrentUser
{
    public sealed class GetCurrentUserHandler
    {
        private readonly IUserRepository _userRepository;
        private readonly ICurrentUser _currentUser;

        public GetCurrentUserHandler(IUserRepository userRepository, ICurrentUser currentUser)
        {
            _userRepository = userRepository;
            _currentUser = currentUser;
        }

        public async Task<UserSummary> HandleAsync(CancellationToken cancellationToken = default)
        {
            var user = await _userRepository.GetByIdAsync(_currentUser.UserId, cancellationToken)
                ?? throw new NotFoundException("User", _currentUser.UserId);

            return new UserSummary(user.Id, user.Name, user.Email);
        }
    }
}
