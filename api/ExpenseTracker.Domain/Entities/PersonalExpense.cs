using ExpenseTracker.Domain.Common;
using ExpenseTracker.Domain.Exceptions;

namespace ExpenseTracker.Domain.Entities
{
    /// <summary>
    /// An expense that belongs to one user only, not split with anyone.
    /// </summary>
    public class PersonalExpense
    {
        public const int DescriptionMaxLength = 250;
        public const int NotesMaxLength = 500;

        /// <summary>Oldest date accepted; protects against typos like year 0202.</summary>
        public static readonly DateOnly MinDate = new(2000, 1, 1);

        public Guid Id { get; private set; }
        public Guid UserId { get; private set; }
        public string Description { get; private set; } = string.Empty;
        public decimal Amount { get; private set; }
        public string Category { get; private set; } = string.Empty;
        public string? Notes { get; private set; }

        /// <summary>The day the money was spent, in the user's own calendar.</summary>
        public DateOnly Date { get; private set; }

        public DateTime CreatedAt { get; private set; }

        private PersonalExpense() { }

        /// <param name="latestAllowedDate">
        /// The latest date accepted. Callers pass "today + 1 day" in UTC so a
        /// user ahead of UTC (e.g. India after midnight) can still log today.
        /// </param>
        public PersonalExpense(
            Guid userId,
            string description,
            decimal amount,
            string category,
            string? notes,
            DateOnly date,
            DateOnly latestAllowedDate)
        {
            if (userId == Guid.Empty)
                throw new ArgumentException("User is required.", nameof(userId));

            Id = Guid.NewGuid();
            UserId = userId;
            CreatedAt = DateTime.UtcNow;

            SetDetails(description, amount, category, notes, date, latestAllowedDate);
        }

        public void Update(
            string description,
            decimal amount,
            string category,
            string? notes,
            DateOnly date,
            DateOnly latestAllowedDate) =>
            SetDetails(description, amount, category, notes, date, latestAllowedDate);

        private void SetDetails(
            string description,
            decimal amount,
            string category,
            string? notes,
            DateOnly date,
            DateOnly latestAllowedDate)
        {
            description = description?.Trim() ?? string.Empty;

            if (description.Length == 0)
                throw new ExpenseValidationException("Description is required.");

            if (description.Length > DescriptionMaxLength)
                throw new ExpenseValidationException(
                    $"Description can be at most {DescriptionMaxLength} characters.");

            if (amount <= 0)
                throw new ExpenseValidationException("Expense amount must be greater than zero.");

            if (!Money.HasValidScale(amount))
                throw new ExpenseValidationException("Expense amount can have at most two decimal places.");

            var normalizedCategory = ExpenseCategories.Normalize(category)
                ?? throw new ExpenseValidationException(
                    $"Category must be one of: {string.Join(", ", ExpenseCategories.All)}.");

            notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();

            if (notes?.Length > NotesMaxLength)
                throw new ExpenseValidationException($"Notes can be at most {NotesMaxLength} characters.");

            if (date < MinDate || date > latestAllowedDate)
                throw new ExpenseValidationException("Date cannot be in the future or before the year 2000.");

            Description = description;
            Amount = amount;
            Category = normalizedCategory;
            Notes = notes;
            Date = date;
        }
    }
}
