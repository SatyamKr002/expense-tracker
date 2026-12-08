using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Expenses.GetGroupExpenses
{
    public sealed record GetGroupExpensesQuery(Guid GroupId);
}
