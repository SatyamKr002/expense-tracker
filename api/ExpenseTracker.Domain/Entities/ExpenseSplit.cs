using ExpenseTracker.Domain.Common;
using ExpenseTracker.Domain.Exceptions;
using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Domain.Entities
{
    public class ExpenseSplit
    {
        public Guid Id { get; private set; }
        public Guid ExpenseId { get; private set; }
        public Guid UserId { get; private set; }
        public decimal Amount { get; private set; }
        
        private ExpenseSplit() { }

        internal ExpenseSplit(Guid expenseId, Guid userId, decimal amount)
        {
            if (expenseId == Guid.Empty)
                throw new ArgumentException(
                    "Expense is required.",
                    nameof(expenseId));

            if (userId == Guid.Empty)
                throw new ArgumentException(
                    "User is required.",
                    nameof(userId));

            ValidateAmount(amount);

            Id = Guid.NewGuid();
            ExpenseId = expenseId;
            UserId = userId;
            Amount = amount;
        }

        internal void ChangeAmount(decimal amount)
        {
            ValidateAmount(amount);
            Amount = amount;
        }

        private static void ValidateAmount(decimal amount)
        {
            if (amount < 0)
                throw new ArgumentOutOfRangeException(
                    nameof(amount),
                    "Split amount cannot be negative.");

            if (!Money.HasValidScale(amount))
                throw new InvalidSplitException(
                    "Split amounts can have at most two decimal places.");
        }
    }
}
