using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;
using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Expenses.GetExpense
{
    public sealed class GetExpenseHandler
    {
        private readonly IExpenseRepository _expenseRepository;
        private readonly IGroupRepository _groupRepository;
        private readonly ICurrentUser _currentUser;

        public GetExpenseHandler(
            IExpenseRepository expenseRepository,
            IGroupRepository groupRepository,
            ICurrentUser currentUser)
        {
            _expenseRepository = expenseRepository;
            _groupRepository = groupRepository;
            _currentUser = currentUser;
        }

        public async Task<GetExpenseResult> HandleAsync(
        GetExpenseQuery query,
        CancellationToken cancellationToken = default)
        {
            var expense = await _expenseRepository.GetByIdAsync(
                query.ExpenseId,
                cancellationToken);

            if (expense is null)
            {
                throw new NotFoundException(
                    "Expense",
                    query.ExpenseId);
            }

            var group =
    await _groupRepository.GetByIdWithMembersAsync(
        expense.GroupId,
        cancellationToken);

            if (group is null)
            {
                throw new NotFoundException(
                    "Group",
                    expense.GroupId);
            }

            if (!group.HasMember(_currentUser.UserId))
            {
                throw new ForbiddenException(
                    "You are not a member of this group.");
            }

            return new GetExpenseResult(
                expense.Id,
                expense.GroupId,
                expense.PaidByUserId,
                expense.Description,
                expense.Amount,
                expense.SplitType.ToString(),
                expense.CreatedAt,
                expense.Splits
                    .Select(x => new GetExpenseSplitResult(
                        x.UserId,
                        x.Amount))
                    .ToList());
        }
    }
}
