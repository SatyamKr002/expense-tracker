using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Expenses.CreateExpense
{
    public sealed record ExpenseSplitResult(
        Guid UserId,
        decimal Amount);

    public sealed record CreateExpenseResult(
        Guid Id,
        Guid GroupId,
        Guid PaidByUserId,
        string Description,
        decimal Amount,
        string SplitType,
        DateTime CreatedAt,
        IReadOnlyCollection<ExpenseSplitResult> Splits);
}
