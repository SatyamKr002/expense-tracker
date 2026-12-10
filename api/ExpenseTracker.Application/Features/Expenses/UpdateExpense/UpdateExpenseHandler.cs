using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Application.Features.Expenses.Common;
using ExpenseTracker.Application.Features.Expenses.CreateExpense;
using ExpenseTracker.Domain.Enums;

namespace ExpenseTracker.Application.Features.Expenses.UpdateExpense
{
    public sealed record UpdateExpenseCommand(
        Guid ExpenseId,
        Guid PaidByUserId,
        string Description,
        decimal Amount,
        SplitType SplitType,
        IReadOnlyCollection<ExpenseParticipant> Participants);

    public sealed class UpdateExpenseHandler
    {
        private readonly IExpenseRepository _expenseRepository;
        private readonly IGroupRepository _groupRepository;
        private readonly ICurrentUser _currentUser;
        private readonly IUnitOfWork _unitOfWork;

        public UpdateExpenseHandler(
            IExpenseRepository expenseRepository,
            IGroupRepository groupRepository,
            ICurrentUser currentUser,
            IUnitOfWork unitOfWork)
        {
            _expenseRepository = expenseRepository;
            _groupRepository = groupRepository;
            _currentUser = currentUser;
            _unitOfWork = unitOfWork;
        }

        public async Task<CreateExpenseResult> HandleAsync(
            UpdateExpenseCommand command,
            CancellationToken cancellationToken = default)
        {
            var expense = await _expenseRepository.GetForUpdateAsync(command.ExpenseId, cancellationToken)
                ?? throw new NotFoundException("Expense", command.ExpenseId);

            var group = await _groupRepository.GetByIdWithMembersAsync(expense.GroupId, cancellationToken)
                ?? throw new NotFoundException("Group", expense.GroupId);

            var currentUserId = _currentUser.UserId;

            if (!group.HasMember(currentUserId))
                throw new ForbiddenException("You are not a member of this group.");

            if (expense.PaidByUserId != currentUserId && group.CreatedByUserId != currentUserId)
                throw new ForbiddenException(
                    "Only the person who paid or the group creator can edit this expense.");

            var shares = ExpenseShares.Calculate(
                group,
                command.PaidByUserId,
                command.Amount,
                command.SplitType,
                command.Participants);

            expense.Update(
                command.PaidByUserId,
                command.Description.Trim(),
                command.Amount,
                command.SplitType,
                shares);

            _expenseRepository.Update(expense);
            await _unitOfWork.SaveChangesAsync(cancellationToken);

            return new CreateExpenseResult(
                expense.Id,
                expense.GroupId,
                expense.PaidByUserId,
                expense.Description,
                expense.Amount,
                expense.SplitType.ToString(),
                expense.CreatedAt,
                expense.Splits
                    .Select(x => new ExpenseSplitResult(x.UserId, x.Amount))
                    .ToList());
        }
    }
}
