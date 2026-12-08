using ExpenseTracker.Domain.Exceptions;
using ExpenseTracker.Domain.Services;

namespace ExpenseTracker.Tests.Domain;

public class SplitCalculatorTests
{
    private static readonly Guid A = Guid.NewGuid();
    private static readonly Guid B = Guid.NewGuid();
    private static readonly Guid C = Guid.NewGuid();

    [Fact]
    public void Equal_split_hands_leftover_cents_to_first_participants()
    {
        var shares = SplitCalculator.Equal(100m, [A, B, C]);

        Assert.Equal([33.34m, 33.33m, 33.33m], shares.Select(x => x.Amount));
        Assert.Equal(100m, shares.Sum(x => x.Amount));
    }

    [Theory]
    [InlineData(0.01, 3)]
    [InlineData(10, 3)]
    [InlineData(999.99, 7)]
    [InlineData(1, 1)]
    public void Equal_split_always_sums_to_total(double total, int people)
    {
        var amount = (decimal)total;
        var users = Enumerable.Range(0, people).Select(_ => Guid.NewGuid()).ToList();

        var shares = SplitCalculator.Equal(amount, users);

        Assert.Equal(amount, shares.Sum(x => x.Amount));
        Assert.All(shares, s => Assert.Equal(decimal.Round(s.Amount, 2), s.Amount));
    }

    [Fact]
    public void Exact_split_must_match_total()
    {
        var ex = Assert.Throws<InvalidSplitException>(() =>
            SplitCalculator.Exact(100m, [(A, 60m), (B, 30m)]));

        Assert.Contains("90.00", ex.Message);
    }

    [Fact]
    public void Exact_split_rejects_more_than_two_decimals()
    {
        // 5.0025 + 5.0025 = 10.005, which would be silently rounded by SQL Server.
        Assert.Throws<ExpenseValidationException>(() =>
            SplitCalculator.Exact(10.005m, [(A, 5.0025m), (B, 5.0025m)]));

        Assert.Throws<InvalidSplitException>(() =>
            SplitCalculator.Exact(10m, [(A, 5.005m), (B, 4.995m)]));
    }

    [Fact]
    public void Exact_split_requires_every_value()
    {
        Assert.Throws<InvalidSplitException>(() =>
            SplitCalculator.Exact(10m, [(A, 10m), (B, null)]));
    }

    [Fact]
    public void Percentage_split_last_participant_absorbs_rounding()
    {
        var shares = SplitCalculator.Percentage(
            100m,
            [(A, 33.33m), (B, 33.33m), (C, 33.34m)]);

        Assert.Equal([33.33m, 33.33m, 33.34m], shares.Select(x => x.Amount));

        var odd = SplitCalculator.Percentage(10m, [(A, 33.33m), (B, 33.33m), (C, 33.34m)]);
        Assert.Equal(10m, odd.Sum(x => x.Amount));
    }

    [Fact]
    public void Percentage_split_must_total_100()
    {
        Assert.Throws<InvalidSplitException>(() =>
            SplitCalculator.Percentage(100m, [(A, 50m), (B, 40m)]));
    }

    [Fact]
    public void Percentage_split_rejects_negative_values()
    {
        Assert.Throws<InvalidSplitException>(() =>
            SplitCalculator.Percentage(100m, [(A, 150m), (B, -50m)]));
    }
}
