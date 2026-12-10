using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Application.Features.Expenses.CreateExpense;
using ExpenseTracker.Domain.Entities;
using ExpenseTracker.Domain.Enums;
using ExpenseTracker.Domain.Services;

namespace ExpenseTracker.Application.Features.Expenses.Common
{
    internal static class ExpenseShares
    {
        public static IReadOnlyCollection<(Guid UserId, decimal Amount)> Calculate(
            Group group,
            Guid paidByUserId,
            decimal amount,
            SplitType splitType,
            IReadOnlyCollection<ExpenseParticipant> participants)
        {
            if (!group.HasMember(paidByUserId))
                throw Invalid("paidByUserId", "Payer must be a member of the group.");

            if (participants.Count == 0)
                throw Invalid("participants", "At least one participant is required.");

            if (participants.GroupBy(x => x.UserId).Any(x => x.Count() > 1))
                throw Invalid("participants", "An expense cannot contain duplicate participants.");

            if (participants.Any(x => !group.HasMember(x.UserId)))
                throw Invalid("participants", "Every participant must be a member of the group.");

            var values = participants
                .Select(x => (x.UserId, x.Value))
                .ToList();

            var shares = splitType switch
            {
                SplitType.Equal => SplitCalculator.Equal(
                    amount,
                    values.Select(x => x.UserId).ToList()),

                SplitType.Exact => SplitCalculator.Exact(amount, values),

                SplitType.Percentage => SplitCalculator.Percentage(amount, values),

                SplitType.Shares => SplitCalculator.Shares(amount, values),

                _ => throw Invalid("splitType", "Unsupported split type.")
            };

            return shares.Select(x => (x.UserId, x.Amount)).ToList();
        }

        public static ValidationException Invalid(string field, string message) =>
            new(new Dictionary<string, string[]> { [field] = [message] });
    }
}
