using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;

namespace ExpenseTracker.Application.Features.Settlements.DeleteSettlement
{
    public sealed record DeleteSettlementCommand(Guid SettlementId);

    public sealed class DeleteSettlementHandler
    {
        private readonly ISettlementRepository _settlementRepository;
        private readonly IGroupRepository _groupRepository;
        private readonly ICurrentUser _currentUser;
        private readonly IUnitOfWork _unitOfWork;

        public DeleteSettlementHandler(
            ISettlementRepository settlementRepository,
            IGroupRepository groupRepository,
            ICurrentUser currentUser,
            IUnitOfWork unitOfWork)
        {
            _settlementRepository = settlementRepository;
            _groupRepository = groupRepository;
            _currentUser = currentUser;
            _unitOfWork = unitOfWork;
        }

        public async Task HandleAsync(DeleteSettlementCommand command, CancellationToken cancellationToken = default)
        {
            var settlement = await _settlementRepository.GetByIdAsync(command.SettlementId, cancellationToken)
                ?? throw new NotFoundException("Settlement", command.SettlementId);

            var group = await _groupRepository.GetByIdWithMembersAsync(settlement.GroupId, cancellationToken)
                ?? throw new NotFoundException("Group", settlement.GroupId);

            var userId = _currentUser.UserId;

            if (!group.HasMember(userId))
                throw new ForbiddenException("You are not a member of this group.");

            if (settlement.PaidByUserId != userId && settlement.PaidToUserId != userId && group.CreatedByUserId != userId)
                throw new ForbiddenException(
                    "Only the people in this payment or the group creator can delete it.");

            _settlementRepository.Remove(settlement);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }
    }
}
