using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Domain.Services;

namespace ExpenseTracker.Application.Features.Groups.RemoveMember
{
    public sealed record RemoveMemberCommand(Guid GroupId, Guid UserId);

    /// <summary>
    /// The group creator can remove anyone else; any member can remove
    /// themselves (leave). A member must be fully settled up first.
    /// </summary>
    public sealed class RemoveMemberHandler
    {
        private readonly IGroupRepository _groupRepository;
        private readonly IExpenseRepository _expenseRepository;
        private readonly ISettlementRepository _settlementRepository;
        private readonly ICurrentUser _currentUser;
        private readonly IUnitOfWork _unitOfWork;

        public RemoveMemberHandler(
            IGroupRepository groupRepository,
            IExpenseRepository expenseRepository,
            ISettlementRepository settlementRepository,
            ICurrentUser currentUser,
            IUnitOfWork unitOfWork)
        {
            _groupRepository = groupRepository;
            _expenseRepository = expenseRepository;
            _settlementRepository = settlementRepository;
            _currentUser = currentUser;
            _unitOfWork = unitOfWork;
        }

        public async Task HandleAsync(
            RemoveMemberCommand command,
            CancellationToken cancellationToken = default)
        {
            var group =
                await _groupRepository.GetByIdWithMembersAsync(command.GroupId, cancellationToken)
                ?? throw new NotFoundException("Group", command.GroupId);

            var currentUserId = _currentUser.UserId;

            if (!group.HasMember(currentUserId))
                throw new ForbiddenException("You are not a member of this group.");

            var isSelf = command.UserId == currentUserId;

            if (!isSelf && group.CreatedByUserId != currentUserId)
                throw new ForbiddenException("Only the group creator can remove other members.");

            var expenses =
                await _expenseRepository.GetByGroupIdAsync(command.GroupId, cancellationToken);

            var settlements =
                await _settlementRepository.GetByGroupIdAsync(command.GroupId, cancellationToken);

            var balance = BalanceCalculator.Calculate(expenses, settlements)
                .FirstOrDefault(x => x.UserId == command.UserId)?.Balance ?? 0;

            if (balance != 0)
                throw new ConflictException(
                    $"This member has an outstanding balance of {balance:0.00}. Settle up before removing them.");

            group.RemoveMember(command.UserId);

            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }
    }
}
