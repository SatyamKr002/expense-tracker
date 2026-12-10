using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Application.Features.Expenses.Common;
using ExpenseTracker.Domain.Entities;

namespace ExpenseTracker.Application.Features.Expenses.CreateExpense
{
    public sealed class CreateExpenseHandler
    {
        private readonly IGroupRepository _groupRepository;
        private readonly IExpenseRepository _expenseRepository;
        private readonly ICurrentUser _currentUser;
        private readonly IUnitOfWork _unitOfWork;

        public CreateExpenseHandler(
            IGroupRepository groupRepository,
            IExpenseRepository expenseRepository,
            ICurrentUser currentUser,
            IUnitOfWork unitOfWork)
        {
            _groupRepository = groupRepository;
            _expenseRepository = expenseRepository;
            _currentUser = currentUser;
            _unitOfWork = unitOfWork;
        }

        public async Task<CreateExpenseResult> HandleAsync(
            CreateExpenseCommand command,
            CancellationToken cancellationToken = default)
        {
            var group =
                await _groupRepository.GetByIdWithMembersAsync(
                    command.GroupId,
                    cancellationToken)
                ?? throw new NotFoundException("Group", command.GroupId);

            if (!group.HasMember(_currentUser.UserId))
                throw new ForbiddenException("You are not a member of this group.");

            var shares = ExpenseShares.Calculate(
                group,
                command.PaidByUserId,
                command.Amount,
                command.SplitType,
                command.Participants);

            var expense = new Expense(
                command.GroupId,
                command.PaidByUserId,
                command.Description.Trim(),
                command.Amount,
                command.SplitType);

            foreach (var share in shares)
                expense.AddSplit(share.UserId, share.Amount);

            expense.ValidateSplits();

            await _expenseRepository.AddAsync(expense, cancellationToken);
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
