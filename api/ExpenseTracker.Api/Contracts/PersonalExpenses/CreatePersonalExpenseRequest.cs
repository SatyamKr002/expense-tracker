namespace ExpenseTracker.Api.Contracts.PersonalExpenses
{
    /// <param name="Date">yyyy-MM-dd; today when omitted.</param>
    public sealed record CreatePersonalExpenseRequest(
        string Description,
        decimal Amount,
        string Category,
        string? Notes,
        DateOnly? Date);
}
