using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;

namespace ExpenseTracker.Application.Features.Groups.GetGroup
{
    public sealed class GetGroupHandler
    {
        private readonly IGroupRepository _groupRepository;
        private readonly IUserRepository _userRepository;
        private readonly IExpenseRepository _expenseRepository;
        private readonly ICurrentUser _currentUser;

        public GetGroupHandler(
            IGroupRepository groupRepository,
            IUserRepository userRepository,
            IExpenseRepository expenseRepository,
            ICurrentUser currentUser)
        {
            _groupRepository = groupRepository;
            _userRepository = userRepository;
            _expenseRepository = expenseRepository;
            _currentUser = currentUser;
        }

        public async Task<GetGroupResult> HandleAsync(
            GetGroupQuery query,
            CancellationToken cancellationToken = default)
        {
            var group =
                await _groupRepository.GetByIdWithMembersAsync(query.GroupId, cancellationToken)
                ?? throw new NotFoundException("Group", query.GroupId);

            if (!group.HasMember(_currentUser.UserId))
                throw new ForbiddenException("You are not a member of this group.");

            var users = (await _userRepository.GetByIdsAsync(
                    group.Members.Select(x => x.UserId),
                    cancellationToken))
                .ToDictionary(x => x.Id);

            var (expenseCount, totalSpent) =
                await _expenseRepository.GetTotalsByGroupIdAsync(group.Id, cancellationToken);

            return new GetGroupResult(
                group.Id,
                group.Name,
                group.CreatedByUserId,
                group.CreatedAt,
                group.Members
                    .OrderBy(x => x.JoinedAt)
                    .Select(member =>
                    {
                        users.TryGetValue(member.UserId, out var user);

                        return new GroupMemberResult(
                            member.UserId,
                            user?.Name ?? "Unknown user",
                            user?.Email ?? string.Empty,
                            member.JoinedAt);
                    })
                    .ToList(),
                expenseCount,
                totalSpent);
        }
    }
}
