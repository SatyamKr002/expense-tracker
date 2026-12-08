using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;
using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Settlements.GetGroupSettlements
{
    public sealed class GetGroupSettlementsHandler
    {
        private readonly IGroupRepository _groupRepository;
        private readonly ISettlementRepository _settlementRepository;
        private readonly ICurrentUser _currentUser;

        public GetGroupSettlementsHandler(
            IGroupRepository groupRepository,
            ISettlementRepository settlementRepository,
            ICurrentUser currentUser)
        {
            _groupRepository = groupRepository;
            _settlementRepository = settlementRepository;
            _currentUser = currentUser;
        }

        public async Task<IReadOnlyList<SettlementResult>>
            HandleAsync(
                GetGroupSettlementsQuery query,
                CancellationToken cancellationToken = default)
        {
            var group =
                await _groupRepository.GetByIdWithMembersAsync(
                    query.GroupId,
                    cancellationToken);

            if (group is null)
            {
                throw new NotFoundException(
                    "Group",
                    query.GroupId);
            }

            if (!group.HasMember(_currentUser.UserId))
            {
                throw new ForbiddenException(
                    "You are not a member of this group.");
            }

            var settlements =
                await _settlementRepository.GetByGroupIdAsync(
                    query.GroupId,
                    cancellationToken);

            return settlements
                .Select(x => new SettlementResult(
                    x.Id,
                    x.GroupId,
                    x.PaidByUserId,
                    x.PaidToUserId,
                    x.Amount,
                    x.CreatedAt))
                .ToList();
        }
    }
}
