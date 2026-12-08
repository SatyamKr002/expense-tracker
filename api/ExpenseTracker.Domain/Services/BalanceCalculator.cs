using ExpenseTracker.Domain.Entities;
using ExpenseTracker.Domain.Exceptions;
using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Domain.Services
{
    public static class BalanceCalculator
    {
        public static IReadOnlyCollection<UserBalance> Calculate(
            IReadOnlyCollection<Expense> expenses,
            IReadOnlyCollection<Settlement> settlements)
        {
            var balances = new Dictionary<Guid, decimal>();

            foreach (var expense in expenses)
            {
                Add(
                    balances,
                    expense.PaidByUserId,
                    expense.Amount);

                foreach (var split in expense.Splits)
                {
                    Add(
                        balances,
                        split.UserId,
                        -split.Amount);
                }
            }

            foreach (var settlement in settlements)
            {
                Add(
                    balances,
                    settlement.PaidByUserId,
                    settlement.Amount);

                Add(
                    balances,
                    settlement.PaidToUserId,
                    -settlement.Amount);
            }

            // Every expense and settlement adds and subtracts the same amount,
            // so balances always net to zero. Amounts are validated to two
            // decimals on the way in; we deliberately do not throw here so a
            // single bad legacy row can never make a group unreadable.

            return balances
                .Select(x => new UserBalance(
                    x.Key,
                    x.Value))
                .ToList();
        }

        private static void Add(IDictionary<Guid, decimal> balances, Guid userId, decimal amount)
        {
            if (!balances.TryAdd(userId, amount))
            {
                balances[userId] += amount;
            }
        }


        public static IReadOnlyCollection<Debt> SimplifyDebts(
            IReadOnlyCollection<UserBalance> balances)
        {
            var creditors = balances
                .Where(x => x.Balance > 0)
                .Select(x => new BalanceEntry(
                    x.UserId,
                    x.Balance))
                .OrderByDescending(x => x.Amount)
                .ToList();

            var debtors = balances
                .Where(x => x.Balance < 0)
                .Select(x => new BalanceEntry(
                    x.UserId,
                    Math.Abs(x.Balance)))
                .OrderByDescending(x => x.Amount)
                .ToList();

            var debts = new List<Debt>();

            var creditorIndex = 0;
            var debtorIndex = 0;

            while (
                creditorIndex < creditors.Count &&
                debtorIndex < debtors.Count)
            {
                var creditor = creditors[creditorIndex];
                var debtor = debtors[debtorIndex];

                var amount = Math.Min(
                    creditor.Amount,
                    debtor.Amount);

                if (amount > 0)
                {
                    debts.Add(new Debt(
                        debtor.UserId,
                        creditor.UserId,
                        amount));
                }

                creditor.Amount -= amount;
                debtor.Amount -= amount;

                if (creditor.Amount == 0)
                    creditorIndex++;

                if (debtor.Amount == 0)
                    debtorIndex++;
            }

            return debts;
        }


        /// <summary>
        /// A settlement is valid when the payer currently owes money in the
        /// group, the receiver is currently owed money, and the amount does
        /// not exceed either side. This is based on net balances rather than
        /// on the simplified-debt plan, so "A pays B" is accepted whenever A
        /// is in debt and B is in credit.
        /// </summary>
        public static void EnsureSettlementAllowed(
            IReadOnlyCollection<UserBalance> balances,
            Guid paidByUserId,
            Guid paidToUserId,
            decimal amount)
        {
            var payerBalance = balances
                .FirstOrDefault(x => x.UserId == paidByUserId)?.Balance ?? 0;

            var receiverBalance = balances
                .FirstOrDefault(x => x.UserId == paidToUserId)?.Balance ?? 0;

            if (payerBalance >= 0)
                throw new InvalidSettlementException(
                    "The payer does not owe anything in this group.");

            if (receiverBalance <= 0)
                throw new InvalidSettlementException(
                    "The receiver is not owed anything in this group.");

            var maximum = Math.Min(-payerBalance, receiverBalance);

            if (amount > maximum)
                throw new InvalidSettlementException(
                    $"Settlement cannot exceed {maximum:0.00}.");
        }

        private sealed class BalanceEntry
        {
            public Guid UserId { get; }

            public decimal Amount { get; set; }

            public BalanceEntry(
                Guid userId,
                decimal amount)
            {
                UserId = userId;
                Amount = amount;
            }
        }

    }
}
