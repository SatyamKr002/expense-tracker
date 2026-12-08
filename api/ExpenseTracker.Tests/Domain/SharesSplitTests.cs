using ExpenseTracker.Domain.Exceptions;
using ExpenseTracker.Domain.Services;

namespace ExpenseTracker.Tests.Domain;

public class SharesSplitTests
{
    private static decimal[] Split(decimal amount, params decimal?[] shares) =>
        SplitCalculator.Shares(amount, shares.Select(s => (Guid.NewGuid(), s)).ToList())
            .Select(x => x.Amount)
            .ToArray();

    [Fact]
    public void Splits_in_proportion_to_shares() =>
        Assert.Equal([500m, 250m, 250m], Split(1000m, 2, 1, 1));

    [Fact]
    public void Fractional_shares_work() =>
        Assert.Equal([60m, 40m], Split(100m, 1.5m, 1));

    [Fact]
    public void Leftover_cents_go_to_the_largest_remainders()
    {
        Assert.Equal([33.34m, 33.33m, 33.33m], Split(100m, 1, 1, 1));
        // 10 * 2/7 = 2.857, 10 * 5/7 = 7.142: the 0.857 remainder wins the spare cent.
        Assert.Equal([2.86m, 7.14m], Split(10m, 2, 5));
        Assert.Equal([0.01m, 0m], Split(0.01m, 1, 1));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(1001)]
    [InlineData(1.555)]
    public void Rejects_bad_share_values(decimal bad) =>
        Assert.Throws<InvalidSplitException>(() => Split(100m, 1, bad));

    [Fact]
    public void Rejects_missing_shares() =>
        Assert.Throws<InvalidSplitException>(() => Split(100m, 1, null));

    [Fact]
    public void Always_adds_up_and_is_within_a_cent_of_exact()
    {
        var random = new Random(7);

        for (var run = 0; run < 2000; run++)
        {
            var amount = random.Next(1, 10_000_00) / 100m;
            var shares = Enumerable.Range(0, random.Next(1, 9))
                .Select(_ => (decimal?)random.Next(1, 20))
                .ToArray();

            var result = Split(amount, shares);
            var total = shares.Sum(s => s!.Value);

            Assert.Equal(amount, result.Sum());
            for (var i = 0; i < shares.Length; i++)
                Assert.True(Math.Abs(result[i] - amount * shares[i]!.Value / total) < 0.01m);
        }
    }
}
