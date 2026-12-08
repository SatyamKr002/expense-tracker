using ExpenseTracker.Domain.Common;
using ExpenseTracker.Domain.Exceptions;

namespace ExpenseTracker.Domain.Services
{
    public sealed record SplitShare(Guid UserId, decimal Amount);

    /// <summary>
    /// Turns an expense amount plus participant inputs into per-user shares
    /// whose sum is always exactly the expense amount.
    /// </summary>
    public static class SplitCalculator
    {
        /// <summary>
        /// Splits evenly. Leftover paise/cents are handed out one at a time
        /// to the first participants, so 100 / 3 = 33.34, 33.33, 33.33.
        /// </summary>
        public static IReadOnlyList<SplitShare> Equal(
            decimal amount,
            IReadOnlyList<Guid> userIds)
        {
            EnsureAmount(amount);

            if (userIds.Count == 0)
                throw new InvalidSplitException("At least one participant is required.");

            var baseAmount = Math.Floor(amount * 100 / userIds.Count) / 100;
            var remaining = amount - baseAmount * userIds.Count;

            var shares = new List<SplitShare>(userIds.Count);

            foreach (var userId in userIds)
            {
                var share = baseAmount;

                if (remaining >= 0.01m)
                {
                    share += 0.01m;
                    remaining -= 0.01m;
                }

                shares.Add(new SplitShare(userId, share));
            }

            return shares;
        }

        /// <summary>
        /// Uses the given amounts as-is; they must add up to the total.
        /// </summary>
        public static IReadOnlyList<SplitShare> Exact(
            decimal amount,
            IReadOnlyList<(Guid UserId, decimal? Value)> participants)
        {
            EnsureAmount(amount);

            if (participants.Count == 0)
                throw new InvalidSplitException("At least one participant is required.");

            var shares = new List<SplitShare>(participants.Count);

            foreach (var (userId, value) in participants)
            {
                if (value is null)
                    throw new InvalidSplitException(
                        "Exact split requires an amount for every participant.");

                if (value < 0)
                    throw new InvalidSplitException("Split amount cannot be negative.");

                if (!Money.HasValidScale(value.Value))
                    throw new InvalidSplitException(
                        "Split amounts can have at most two decimal places.");

                shares.Add(new SplitShare(userId, value.Value));
            }

            var total = shares.Sum(x => x.Amount);

            if (total != amount)
                throw new InvalidSplitException(
                    $"Split amounts add up to {total:0.00} but the expense is {amount:0.00}.");

            return shares;
        }

        /// <summary>
        /// Splits by percentage (must total 100). Each share is rounded to
        /// two decimals and the last participant absorbs the rounding
        /// difference so the shares always sum to the total.
        /// </summary>
        public static IReadOnlyList<SplitShare> Percentage(
            decimal amount,
            IReadOnlyList<(Guid UserId, decimal? Value)> participants)
        {
            EnsureAmount(amount);

            if (participants.Count == 0)
                throw new InvalidSplitException("At least one participant is required.");

            if (participants.Any(x => x.Value is null))
                throw new InvalidSplitException(
                    "Percentage split requires a percentage for every participant.");

            if (participants.Any(x => x.Value < 0))
                throw new InvalidSplitException("Percentages cannot be negative.");

            var percentageTotal = participants.Sum(x => x.Value!.Value);

            if (percentageTotal != 100m)
                throw new InvalidSplitException(
                    $"Percentages must total 100 (got {percentageTotal}).");

            var shares = new List<SplitShare>(participants.Count);
            decimal allocated = 0;

            for (var i = 0; i < participants.Count; i++)
            {
                var (userId, percentage) = participants[i];

                var share = i == participants.Count - 1
                    ? amount - allocated
                    : Math.Round(
                        amount * percentage!.Value / 100m,
                        Money.Scale,
                        MidpointRounding.AwayFromZero);

                if (share < 0)
                    throw new InvalidSplitException(
                        "Percentages produce a negative share after rounding.");

                shares.Add(new SplitShare(userId, share));
                allocated += share;
            }

            return shares;
        }

        /// <summary>
        /// Splits in proportion to each participant's shares (2 shares pays
        /// twice as much as 1). Uses the largest-remainder method: everyone
        /// gets their amount rounded down to the cent, then the leftover cents
        /// go one each to the largest rounded-off fractions (ties: list order).
        /// Shares always sum to the total and no one is off by more than 1 cent.
        /// </summary>
        public static IReadOnlyList<SplitShare> Shares(
            decimal amount,
            IReadOnlyList<(Guid UserId, decimal? Value)> participants)
        {
            EnsureAmount(amount);

            if (participants.Count == 0)
                throw new InvalidSplitException("At least one participant is required.");

            if (participants.Any(x => x.Value is null))
                throw new InvalidSplitException(
                    "Shares split requires a number of shares for every participant.");

            if (participants.Any(x => x.Value <= 0))
                throw new InvalidSplitException("Each participant needs more than zero shares.");

            if (participants.Any(x => x.Value > MaxShares || !Money.HasValidScale(x.Value!.Value)))
                throw new InvalidSplitException(
                    $"Shares must be at most {MaxShares} with up to two decimal places.");

            var totalShares = participants.Sum(x => x.Value!.Value);
            var totalCents = amount * 100m;

            var allocations = participants
                .Select((p, index) =>
                {
                    var exactCents = totalCents * p.Value!.Value / totalShares;
                    var cents = Math.Floor(exactCents);
                    return (p.UserId, Index: index, Cents: cents, Remainder: exactCents - cents);
                })
                .ToList();

            var leftover = (int)(totalCents - allocations.Sum(x => x.Cents));

            var bonus = allocations
                .OrderByDescending(x => x.Remainder)
                .ThenBy(x => x.Index)
                .Take(leftover)
                .Select(x => x.Index)
                .ToHashSet();

            return allocations
                .Select(x => new SplitShare(x.UserId, (x.Cents + (bonus.Contains(x.Index) ? 1 : 0)) / 100m))
                .ToList();
        }

        public const decimal MaxShares = 1000m;

        private static void EnsureAmount(decimal amount)
        {
            if (amount <= 0)
                throw new ExpenseValidationException("Expense amount must be greater than zero.");

            if (!Money.HasValidScale(amount))
                throw new ExpenseValidationException(
                    "Expense amount can have at most two decimal places.");
        }
    }
}
