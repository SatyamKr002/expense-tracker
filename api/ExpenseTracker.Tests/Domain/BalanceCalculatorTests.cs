using ExpenseTracker.Domain.Entities;
using ExpenseTracker.Domain.Enums;
using ExpenseTracker.Domain.Exceptions;
using ExpenseTracker.Domain.Services;

namespace ExpenseTracker.Tests.Domain;

public class BalanceCalculatorTests
{
    private static readonly Guid GroupId = Guid.NewGuid();
    private static readonly Guid A = Guid.NewGuid();
    private static readonly Guid B = Guid.NewGuid();
    private static readonly Guid C = Guid.NewGuid();

    private static Expense EqualExpense(Guid paidBy, decimal amount, params Guid[] participants)
    {
        var expense = new Expense(GroupId, paidBy, "test", amount, SplitType.Equal);

        foreach (var share in SplitCalculator.Equal(amount, participants))
            expense.AddSplit(share.UserId, share.Amount);

        expense.ValidateSplits();
        return expense;
    }

    private static decimal BalanceOf(IEnumerable<UserBalance> balances, Guid user) =>
        balances.Single(x => x.UserId == user).Balance;

    [Fact]
    public void Payer_is_owed_what_others_consumed()
    {
        var balances = BalanceCalculator.Calculate([EqualExpense(A, 90m, A, B, C)], []);

        Assert.Equal(60m, BalanceOf(balances, A));
        Assert.Equal(-30m, BalanceOf(balances, B));
        Assert.Equal(-30m, BalanceOf(balances, C));
        Assert.Equal(0m, balances.Sum(x => x.Balance));
    }

    [Fact]
    public void Settlement_moves_balances_toward_zero()
    {
        var balances = BalanceCalculator.Calculate(
            [EqualExpense(A, 90m, A, B, C)],
            [new Settlement(GroupId, B, A, 30m)]);

        Assert.Equal(30m, BalanceOf(balances, A));
        Assert.Equal(0m, BalanceOf(balances, B));
    }

    [Fact]
    public void Simplify_produces_minimal_transfers()
    {
        // A paid 90 for A,B,C; B paid 30 for B,C -> A +60, B -15, C -45
        var balances = BalanceCalculator.Calculate(
            [EqualExpense(A, 90m, A, B, C), EqualExpense(B, 30m, B, C)],
            []);

        var debts = BalanceCalculator.SimplifyDebts(balances);

        Assert.Equal(2, debts.Count);
        Assert.Contains(debts, d => d.FromUserId == C && d.ToUserId == A && d.Amount == 45m);
        Assert.Contains(debts, d => d.FromUserId == B && d.ToUserId == A && d.Amount == 15m);
    }

    [Fact]
    public void Settlement_is_allowed_between_any_debtor_and_creditor()
    {
        // A +50, B +10, C -30, D -30. The simplified plan is
        // C->A 30, D->A 20, D->B 10, so "C pays B" is not in it. It was
        // rejected before; it is a legitimate payment and must be allowed.
        var d = Guid.NewGuid();
        UserBalance[] balances =
        [
            new(A, 50m), new(B, 10m), new(C, -30m), new(d, -30m)
        ];

        var plan = BalanceCalculator.SimplifyDebts(balances);
        Assert.DoesNotContain(plan, x => x.FromUserId == C && x.ToUserId == B);

        BalanceCalculator.EnsureSettlementAllowed(balances, C, B, 10m);
        BalanceCalculator.EnsureSettlementAllowed(balances, C, A, 30m);
    }

    [Fact]
    public void Settlement_cannot_exceed_what_is_owed()
    {
        var balances = BalanceCalculator.Calculate([EqualExpense(A, 90m, A, B, C)], []);

        Assert.Throws<InvalidSettlementException>(() =>
            BalanceCalculator.EnsureSettlementAllowed(balances, B, A, 30.01m));
    }

    [Fact]
    public void Settlement_requires_payer_in_debt_and_receiver_in_credit()
    {
        var balances = BalanceCalculator.Calculate([EqualExpense(A, 90m, A, B, C)], []);

        Assert.Throws<InvalidSettlementException>(() =>
            BalanceCalculator.EnsureSettlementAllowed(balances, A, B, 10m));

        Assert.Throws<InvalidSettlementException>(() =>
            BalanceCalculator.EnsureSettlementAllowed(balances, B, C, 10m));
    }
}
