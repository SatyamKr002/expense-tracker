namespace ExpenseTracker.Domain.Common
{
    /// <summary>
    /// Money rules shared by every entity that stores an amount.
    /// Amounts are persisted as decimal(18,2), so anything with more than
    /// two decimal places would be silently rounded by the database and
    /// break the invariant that splits add up to the expense total.
    /// </summary>
    public static class Money
    {
        public const int Scale = 2;

        public static bool HasValidScale(decimal amount) =>
            decimal.Round(amount, Scale) == amount;
    }
}
