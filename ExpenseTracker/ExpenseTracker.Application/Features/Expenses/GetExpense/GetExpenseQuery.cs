using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Expenses.GetExpense
{
    public sealed record GetExpenseQuery(Guid ExpenseId);
}
