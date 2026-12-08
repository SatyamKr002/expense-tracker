using ExpenseTracker.Domain.Entities;

namespace ExpenseTracker.Application.Features.PersonalExpenses
{
    public sealed record PersonalExpenseResult(
        Guid Id,
        string Description,
        decimal Amount,
        string Category,
        string? Notes,
        DateOnly Date,
        DateTime CreatedAt)
    {
        public static PersonalExpenseResult From(PersonalExpense e) =>
            new(e.Id, e.Description, e.Amount, e.Category, e.Notes, e.Date, e.CreatedAt);
    }
}
