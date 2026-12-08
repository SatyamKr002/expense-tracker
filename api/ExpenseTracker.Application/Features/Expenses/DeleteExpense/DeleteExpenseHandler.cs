using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;

namespace ExpenseTracker.Application.Features.Expenses.DeleteExpense
{
    public sealed record DeleteExpenseCommand(Guid ExpenseId);

    /// <summary>
    /// The person who paid, or the group creator, can delete an expense.
    /// </summary>
    public sealed class DeleteExpenseHandler
    {
        private readonly IExpenseRepository _expenseRepository;
        private readonly IGroupRepository _groupRepository;
        private readonly ICurrentUser _currentUser;
        private readonly IUnitOfWork _unitOfWork;

        public DeleteExpenseHandler(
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

        public async Task HandleAsync(
            DeleteExpenseCommand command,
            CancellationToken cancellationToken = default)
        {
            var expense = await _expenseRepository.GetByIdAsync(command.ExpenseId, cancellationToken)
                ?? throw new NotFoundException("Expense", command.ExpenseId);

            var group = await _groupRepository.GetByIdWithMembersAsync(expense.GroupId, cancellationToken)
                ?? throw new NotFoundException("Group", expense.GroupId);

            var currentUserId = _currentUser.UserId;

            if (!group.HasMember(currentUserId))
                throw new ForbiddenException("You are not a member of this group.");

            if (expense.PaidByUserId != currentUserId && group.CreatedByUserId != currentUserId)
                throw new ForbiddenException(
                    "Only the person who paid or the group creator can delete this expense.");

            _expenseRepository.Remove(expense);

            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }
    }
}
