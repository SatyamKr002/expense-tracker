namespace ExpenseTracker.Api.Contracts.PersonalExpenses
{
    public sealed record UpdatePersonalExpenseRequest(
        string Description,
        decimal Amount,
        string Category,
        string? Notes,
        DateOnly Date);
}
