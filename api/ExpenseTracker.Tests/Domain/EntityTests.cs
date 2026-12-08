using ExpenseTracker.Domain.Entities;
using ExpenseTracker.Domain.Enums;
using ExpenseTracker.Domain.Exceptions;

namespace ExpenseTracker.Tests.Domain;

public class EntityTests
{
    [Fact]
    public void Expense_rejects_amount_with_more_than_two_decimals()
    {
        Assert.Throws<ExpenseValidationException>(() =>
            new Expense(Guid.NewGuid(), Guid.NewGuid(), "x", 10.005m, SplitType.Equal));
    }

    [Fact]
    public void Settlement_rejects_amount_with_more_than_two_decimals()
    {
        Assert.Throws<InvalidSettlementException>(() =>
            new Settlement(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), 1.001m));
    }

    [Fact]
    public void Settlement_rejects_paying_yourself()
    {
        var user = Guid.NewGuid();

        Assert.Throws<InvalidSettlementException>(() =>
            new Settlement(Guid.NewGuid(), user, user, 10m));
    }

    [Fact]
    public void Group_creator_is_a_member_and_cannot_be_removed()
    {
        var creator = Guid.NewGuid();
        var group = new Group("Trip", creator);

        Assert.True(group.HasMember(creator));
        Assert.Throws<InvalidMemberOperationException>(() => group.RemoveMember(creator));
    }

    [Fact]
    public void Group_member_can_be_added_and_removed()
    {
        var group = new Group("Trip", Guid.NewGuid());
        var member = Guid.NewGuid();

        group.AddMember(member);
        Assert.Throws<DuplicateMemberException>(() => group.AddMember(member));

        group.RemoveMember(member);
        Assert.False(group.HasMember(member));
    }

    [Fact]
    public void User_email_is_normalized()
    {
        var user = new User(" Bob ", "  Bob@Example.COM ", "hash");

        Assert.Equal("bob@example.com", user.Email);
        Assert.Equal("Bob", user.Name);
    }

    [Fact]
    public void Refresh_token_revocation_keeps_the_first_reason()
    {
        var now = DateTime.UtcNow;
        var token = new RefreshToken(Guid.NewGuid(), "hash", now, now.AddDays(7));
        var replacement = Guid.NewGuid();

        Assert.True(token.IsActive(now));

        token.Revoke(now, replacement);
        token.Revoke(now.AddMinutes(1));

        Assert.False(token.IsActive(now));
        Assert.Equal(now, token.RevokedAt);
        Assert.Equal(replacement, token.ReplacedByTokenId);
        Assert.True(token.IsExpired(now.AddDays(7)));
        Assert.Throws<ArgumentException>(() => new RefreshToken(Guid.NewGuid(), "hash", now, now));
    }
}
