using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Application.Common.Paging;
using ExpenseTracker.Application.Features.PersonalExpenses;
using ExpenseTracker.Domain.Entities;
using ExpenseTracker.Domain.Exceptions;

namespace ExpenseTracker.Tests.Application;

public class PersonalExpenseTests
{
    private static readonly DateOnly Today = DateOnly.FromDateTime(DateTime.UtcNow);

    private readonly FakeStore _store = new();
    private readonly User _alice;
    private readonly User _bob;

    public PersonalExpenseTests()
    {
        _alice = _store.AddUser("Alice");
        _bob = _store.AddUser("Bob");
    }

    private CreatePersonalExpenseHandler Create(User as_) =>
        new(new FakePersonalExpenseRepository(_store), new FakeCurrentUser(as_.Id), _store);

    private GetMyPersonalExpensesHandler List(User as_) =>
        new(new FakePersonalExpenseRepository(_store), new FakeCurrentUser(as_.Id));

    private DeletePersonalExpenseHandler Delete(User as_) =>
        new(new FakePersonalExpenseRepository(_store), new FakeCurrentUser(as_.Id), _store);

    [Fact]
    public async Task Creates_and_normalizes()
    {
        var r = await Create(_alice).HandleAsync(new("  Petrol ", 500m, "transport", "  ", Today.AddDays(-1)));

        Assert.Equal("Petrol", r.Description);
        Assert.Equal("Transport", r.Category);
        Assert.Null(r.Notes);
        Assert.Equal(Today.AddDays(-1), r.Date);
        Assert.Equal(_alice.Id, _store.PersonalExpenses.Single().UserId);
    }

    [Fact]
    public async Task Date_defaults_to_today()
    {
        var r = await Create(_alice).HandleAsync(new("Tea", 20m, "Food", null, null));
        Assert.Equal(Today, r.Date);
    }

    [Fact]
    public async Task Users_only_see_their_own_newest_first()
    {
        await Create(_alice).HandleAsync(new("Old", 10m, "Food", null, Today.AddDays(-5)));
        await Create(_alice).HandleAsync(new("New", 10m, "Food", null, Today));
        await Create(_bob).HandleAsync(new("Bob's", 10m, "Food", null, Today));

        var mine = await List(_alice).HandleAsync(new(new PageRequest(1, 20)));

        Assert.Equal(["New", "Old"], mine.Items.Select(x => x.Description));
        Assert.Equal(2, mine.TotalCount);
    }

    [Fact]
    public async Task Only_the_owner_can_delete_and_others_get_not_found()
    {
        var r = await Create(_alice).HandleAsync(new("Tea", 20m, "Food", null, null));

        await Assert.ThrowsAsync<NotFoundException>(() => Delete(_bob).HandleAsync(new(r.Id)));
        Assert.Single(_store.PersonalExpenses);

        await Delete(_alice).HandleAsync(new(r.Id));
        Assert.Empty(_store.PersonalExpenses);
    }

    [Theory]
    [InlineData("", 10, "Food", 0)]           // no description
    [InlineData("Tea", 0, "Food", 0)]         // zero amount
    [InlineData("Tea", 10.555, "Food", 0)]    // 3 decimals
    [InlineData("Tea", 10, "Crypto", 0)]      // unknown category
    [InlineData("Tea", 10, "Food", 5)]        // future date
    public async Task Rejects_invalid_input(string description, decimal amount, string category, int daysFromToday)
    {
        await Assert.ThrowsAsync<ExpenseValidationException>(() =>
            Create(_alice).HandleAsync(new(description, amount, category, null, Today.AddDays(daysFromToday))));
        Assert.Empty(_store.PersonalExpenses);
    }

    [Fact]
    public async Task Tomorrow_utc_is_allowed_for_users_ahead_of_utc()
    {
        // 1 AM in India is still yesterday in UTC.
        var r = await Create(_alice).HandleAsync(new("Midnight snack", 99m, "Food", null, Today.AddDays(1)));
        Assert.Equal(Today.AddDays(1), r.Date);
    }
}
