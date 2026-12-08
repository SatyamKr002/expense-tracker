using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Domain.Entities;
using ExpenseTracker.Domain.Services;

namespace ExpenseTracker.Application.Features.Settlements.CreateSettlement
{
    public sealed class CreateSettlementHandler
    {
        private readonly IGroupRepository _groupRepository;
        private readonly IExpenseRepository _expenseRepository;
        private readonly ISettlementRepository _settlementRepository;
        private readonly ICurrentUser _currentUser;
        private readonly IUnitOfWork _unitOfWork;

        public CreateSettlementHandler(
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

        public async Task<CreateSettlementResult> HandleAsync(
            CreateSettlementCommand command,
            CancellationToken cancellationToken = default)
        {
            var group =
                await _groupRepository.GetByIdWithMembersAsync(
                    command.GroupId,
                    cancellationToken)
                ?? throw new NotFoundException("Group", command.GroupId);

            if (!group.HasMember(_currentUser.UserId))
                throw new ForbiddenException("You are not a member of this group.");

            if (!group.HasMember(command.PaidByUserId))
                throw Invalid("paidByUserId", "Settlement payer must be a member of the group.");

            if (!group.HasMember(command.PaidToUserId))
                throw Invalid("paidToUserId", "Settlement receiver must be a member of the group.");

            // Construct first so basic rules (positive, 2 decimals, not self) fail fast.
            var settlement = new Settlement(
                command.GroupId,
                command.PaidByUserId,
                command.PaidToUserId,
                command.Amount);

            var expenses =
                await _expenseRepository.GetByGroupIdAsync(command.GroupId, cancellationToken);

            var settlements =
                await _settlementRepository.GetByGroupIdAsync(command.GroupId, cancellationToken);

            var balances = BalanceCalculator.Calculate(expenses, settlements);

            BalanceCalculator.EnsureSettlementAllowed(
                balances,
                command.PaidByUserId,
                command.PaidToUserId,
                command.Amount);

            await _settlementRepository.AddAsync(settlement, cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);

            return new CreateSettlementResult(
                settlement.Id,
                settlement.GroupId,
                settlement.PaidByUserId,
                settlement.PaidToUserId,
                settlement.Amount,
                settlement.CreatedAt);
        }

        private static ValidationException Invalid(string field, string message) =>
            new(new Dictionary<string, string[]> { [field] = [message] });
    }
}
