namespace ExpenseTracker.Application.Abstractions.Ai
{
    /// <summary>What the parser gets: the sentence plus context to resolve it.</summary>
    /// <param name="Text">What the user typed or said, e.g. "Spent 450 on pizza at Dominos yesterday".</param>
    /// <param name="Today">The user's local date, for words like "yesterday".</param>
    /// <param name="Categories">Allowed categories; the parser must pick one of these.</param>
    /// <param name="PeopleNames">Group member names, for "paid by" and "split with". Empty for personal expenses.</param>
    public sealed record ExpenseParseInput(
        string Text,
        DateOnly Today,
        IReadOnlyList<string> Categories,
        IReadOnlyList<string> PeopleNames);

    /// <summary>
    /// Raw parser output. Every field may be missing or wrong: the handler
    /// validates all of it before anything reaches the client.
    /// </summary>
    /// <param name="PaidBy">A name from PeopleNames, or "me" for the speaker.</param>
    /// <param name="SplitWith">Names from PeopleNames and/or "me".</param>
    public sealed record ExpenseParseOutput(
        decimal? Amount,
        string? Description,
        string? Merchant,
        string? Category,
        DateOnly? Date,
        string? PaidBy,
        IReadOnlyList<string> SplitWith);

    /// <summary>An AI model that turns a sentence into expense fields.</summary>
    public interface IExpenseTextParser
    {
        /// <summary>False when no AI provider is configured.</summary>
        bool IsEnabled { get; }

        /// <summary>Returns null if the model could not be reached or answered nonsense.</summary>
        Task<ExpenseParseOutput?> ParseAsync(ExpenseParseInput input, CancellationToken cancellationToken = default);
    }
}
