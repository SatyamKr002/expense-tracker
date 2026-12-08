namespace ExpenseTracker.Api.Contracts.Ai
{
    /// <param name="Text">What the user said or typed.</param>
    /// <param name="GroupId">Set when filling a group expense, to match member names.</param>
    /// <param name="Today">The user's local date (yyyy-MM-dd), for "yesterday" etc.</param>
    public sealed record ParseExpenseRequest(string Text, Guid? GroupId, DateOnly? Today);
}
