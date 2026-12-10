using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Domain.Services;

namespace ExpenseTracker.Application.Features.Groups.DeleteGroup
{
    public sealed record DeleteGroupCommand(Guid GroupId);

    public sealed class DeleteGroupHandler
    {
        private readonly IGroupRepository _groupRepository;
        private readonly IExpenseRepository _expenseRepository;
        private readonly ISettlementRepository _settlementRepository;
        private readonly ICurrentUser _currentUser;
        private readonly IUnitOfWork _unitOfWork;

        public DeleteGroupHandler(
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

        public async Task HandleAsync(DeleteGroupCommand command, CancellationToken cancellationToken = default)
        {
            var group = await _groupRepository.GetByIdWithMembersAsync(command.GroupId, cancellationToken)
                ?? throw new NotFoundException("Group", command.GroupId);

            if (!group.HasMember(_currentUser.UserId))
                throw new ForbiddenException("You are not a member of this group.");

            if (group.CreatedByUserId != _currentUser.UserId)
                throw new ForbiddenException("Only the group creator can delete the group.");

            var expenses = await _expenseRepository.GetByGroupIdAsync(group.Id, cancellationToken);
            var settlements = await _settlementRepository.GetByGroupIdAsync(group.Id, cancellationToken);

            var unsettled = BalanceCalculator.Calculate(expenses, settlements).Count(x => x.Balance != 0);

            if (unsettled > 0)
                throw new ConflictException(
                    "Everyone must be settled up before the group can be deleted.");

            _groupRepository.Remove(group);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }
    }
}
