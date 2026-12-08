using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Expenses.GetExpense
{
    public sealed record GetExpenseSplitResult(
        Guid UserId,
        decimal Amount);

    public sealed record GetExpenseResult(
        Guid Id,
        Guid GroupId,
        Guid PaidByUserId,
        string Description,
        decimal Amount,
        string SplitType,
        DateTime CreatedAt,
        IReadOnlyCollection<GetExpenseSplitResult> Splits);
}
