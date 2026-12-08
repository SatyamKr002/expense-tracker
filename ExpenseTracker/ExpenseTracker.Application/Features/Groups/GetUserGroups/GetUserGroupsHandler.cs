using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;

namespace ExpenseTracker.Application.Features.Groups.GetUserGroups
{
    public sealed class GetUserGroupsHandler
    {
        private readonly IGroupRepository _groupRepository;
        private readonly ICurrentUser _currentUser;

        public GetUserGroupsHandler(IGroupRepository groupRepository, ICurrentUser currentUser)
        {
            _groupRepository = groupRepository;
            _currentUser = currentUser;
        }

        public async Task<IReadOnlyList<UserGroupResult>> HandleAsync(
            GetUserGroupsQuery query,
            CancellationToken cancellationToken = default)
        {
            var groups = await _groupRepository.GetByUserIdAsync(
                _currentUser.UserId,
                cancellationToken);

            return groups
                .Select(group => new UserGroupResult(
                    group.Id,
                    group.Name,
                    group.CreatedByUserId,
                    group.CreatedAt,
                    group.Members.Count))
                .ToList();
        }
    }
}
