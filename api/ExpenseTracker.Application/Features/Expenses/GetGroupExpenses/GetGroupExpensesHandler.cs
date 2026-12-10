using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Application.Common.Paging;
using ExpenseTracker.Application.Features.Expenses.GetExpense;
using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Expenses.GetGroupExpenses
{
    public sealed class GetGroupExpensesHandler
    {
        private readonly IExpenseRepository _expenseRepository;
        private readonly IGroupRepository _groupRepository;
        private readonly ICurrentUser _currentUser;


        public GetGroupExpensesHandler(IExpenseRepository expenseRepository,
             ICurrentUser currentUser, IGroupRepository groupRepository)
        {
            _expenseRepository = expenseRepository;
            _groupRepository = groupRepository;
            _currentUser = currentUser;
        }

        public async Task<PagedResult<GetExpenseResult>> HandleAsync(
        GetGroupExpensesQuery query,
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

            var (expenses, totalCount) =
                await _expenseRepository.GetPageByGroupIdAsync(
                    query.GroupId,
                    query.Page.Skip,
                    query.Page.PageSize,
                    cancellationToken);

            var items = expenses
                .Select(expense => new GetExpenseResult(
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
                        .ToList()))
                .ToList();

            return new PagedResult<GetExpenseResult>(items, query.Page.Page, query.Page.PageSize, totalCount);
        }

    }
}
