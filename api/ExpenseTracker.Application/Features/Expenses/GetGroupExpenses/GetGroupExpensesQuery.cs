using ExpenseTracker.Application.Common.Paging;

namespace ExpenseTracker.Application.Features.Expenses.GetGroupExpenses
{
    public sealed record GetGroupExpensesQuery(Guid GroupId, PageRequest Page);
}
