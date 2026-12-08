namespace ExpenseTracker.Domain.Common
{
    /// <summary>Categories for personal expenses (also what the AI parser picks from).</summary>
    public static class ExpenseCategories
    {
        public const string Other = "Other";

        public static readonly IReadOnlyList<string> All =
            ["Food", "Transport", "Shopping", "Bills", "Entertainment", Other];

        /// <summary>The canonical spelling ("food" → "Food"), or null if unknown.</summary>
        public static string? Normalize(string? category) =>
            category is null
                ? null
                : All.FirstOrDefault(c => c.Equals(category.Trim(), StringComparison.OrdinalIgnoreCase));
    }
}
