using ExpenseTracker.Domain.Common;
using ExpenseTracker.Domain.Exceptions;
using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Domain.Entities
{
    public class Settlement
    {
        public Guid Id { get; private set; }
        public Guid GroupId { get; private set; }
        public Guid PaidByUserId { get; private set; }
        public Guid PaidToUserId { get; private set; }
        public decimal Amount { get; private set; }
        public DateTime CreatedAt { get; private set; }

        private Settlement() { }

        public Settlement(Guid groupId, Guid paidByUserId, Guid paidToUserId, decimal amount)
        {
            if (groupId == Guid.Empty)
                throw new ArgumentException(
                    "Group is required.",
                    nameof(groupId));

            if (paidByUserId == Guid.Empty)
                throw new ArgumentException(
                    "Payer is required.",
                    nameof(paidByUserId));

            if (paidToUserId == Guid.Empty)
                throw new ArgumentException(
                    "Receiver is required.",
                    nameof(paidToUserId));

            if (paidByUserId == paidToUserId)
                throw new InvalidSettlementException(
                    "A user cannot settle with themselves.");

            if (amount <= 0)
                throw new ArgumentOutOfRangeException(
                    nameof(amount),
                    "Settlement amount must be greater than zero.");

            if (!Money.HasValidScale(amount))
                throw new InvalidSettlementException(
                    "Settlement amount can have at most two decimal places.");

            Id = Guid.NewGuid();
            GroupId = groupId;
            PaidByUserId = paidByUserId;
            PaidToUserId = paidToUserId;
            Amount = amount;
            CreatedAt = DateTime.UtcNow;
        }
    }
}
