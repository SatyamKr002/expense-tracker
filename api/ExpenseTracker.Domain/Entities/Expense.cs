using ExpenseTracker.Domain.Common;
using ExpenseTracker.Domain.Enums;
using ExpenseTracker.Domain.Exceptions;
using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Domain.Entities
{
    public class Expense
    {
        private readonly List<ExpenseSplit> _splits = [];

        public Guid Id { get; private set; }
        public Guid GroupId { get; private set; }
        public Guid PaidByUserId { get; private set; }
        public string Description { get; private set; } = string.Empty;
        public decimal Amount { get; private set; }
        public SplitType SplitType { get; private set; }
        public DateTime CreatedAt { get; private set; }

        public IReadOnlyCollection<ExpenseSplit> Splits => _splits;
        private Expense() { }

        public Expense(Guid groupId, Guid paidByUserId, string description, decimal amount, SplitType splitType)
        {
            if (groupId == Guid.Empty)
                throw new ArgumentException("Group is required.", nameof(groupId));

            ValidateDetails(paidByUserId, description, amount);

            Id = Guid.NewGuid();
            GroupId = groupId;
            PaidByUserId = paidByUserId;
            Description = description;
            Amount = amount;
            SplitType = splitType;
            CreatedAt = DateTime.UtcNow;
        }

        public void Update(
            Guid paidByUserId,
            string description,
            decimal amount,
            SplitType splitType,
            IReadOnlyCollection<(Guid UserId, decimal Amount)> shares)
        {
            ValidateDetails(paidByUserId, description, amount);

            if (shares.Count == 0)
                throw new InvalidSplitException("Expense must contain at least one split.");

            if (shares.GroupBy(x => x.UserId).Any(x => x.Count() > 1))
                throw new InvalidSplitException("Duplicate participant detected.");

            if (shares.Sum(x => x.Amount) != amount)
                throw new ExpenseValidationException(
                    "Expense amount must equal the total of all splits.");

            PaidByUserId = paidByUserId;
            Description = description;
            Amount = amount;
            SplitType = splitType;

            var newAmounts = shares.ToDictionary(x => x.UserId, x => x.Amount);

            _splits.RemoveAll(x => !newAmounts.ContainsKey(x.UserId));

            foreach (var split in _splits)
                split.ChangeAmount(newAmounts[split.UserId]);

            foreach (var (userId, share) in shares)
            {
                if (!_splits.Any(x => x.UserId == userId))
                    _splits.Add(new ExpenseSplit(Id, userId, share));
            }
        }

        private static void ValidateDetails(Guid paidByUserId, string description, decimal amount)
        {
            if (paidByUserId == Guid.Empty)
                throw new ArgumentException("Payer is required.", nameof(paidByUserId));

            if (string.IsNullOrWhiteSpace(description))
                throw new ArgumentException("Description is required.", nameof(description));

            if (amount <= 0)
                throw new ArgumentOutOfRangeException(nameof(amount),
                    "Expense amount must be greater than Zero.");

            if (!Money.HasValidScale(amount))
                throw new ExpenseValidationException(
                    "Expense amount can have at most two decimal places.");
        }

        public void AddSplit(
           Guid userId,
           decimal amount)
        {
            if (_splits.Any(x => x.UserId == userId))
            {
                throw new InvalidSplitException(
                    "Duplicate participant detected.");
            }

            _splits.Add(
                new ExpenseSplit(
                    Id,
                    userId,
                    amount));
        }

        public void ValidateSplits()
        {
            if (_splits.Count == 0)
            {
                throw new InvalidSplitException(
                    "Expense must contain at least one split.");
            }

            var total = _splits.Sum(x => x.Amount);

            if (total != Amount)
            {
                throw new ExpenseValidationException(
                    "Expense amount must equal the total of all splits.");
            }
        }
    }
}
