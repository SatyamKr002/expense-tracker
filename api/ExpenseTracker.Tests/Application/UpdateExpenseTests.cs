using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Application.Features.Expenses.CreateExpense;
using ExpenseTracker.Application.Features.Expenses.UpdateExpense;
using ExpenseTracker.Application.Features.PersonalExpenses;
using ExpenseTracker.Domain.Entities;
using ExpenseTracker.Domain.Enums;
using ExpenseTracker.Domain.Exceptions;

namespace ExpenseTracker.Tests.Application;

public class UpdateExpenseTests
{
    private static readonly DateOnly Today = DateOnly.FromDateTime(DateTime.UtcNow);

    private readonly FakeStore _store = new();
    private readonly User _alice;
    private readonly User _bob;
    private readonly User _carol;
    private readonly User _dave;
    private readonly Group _group;
    private readonly FakeCurrentUser _currentUser;

    public UpdateExpenseTests()
    {
        _alice = _store.AddUser("Alice");
        _bob = _store.AddUser("Bob");
        _carol = _store.AddUser("Carol");
        _dave = _store.AddUser("Dave");

        // Alice created the group; Bob and Carol are members, Dave is not.
        _group = new Group("Trip", _alice.Id);
        _group.AddMember(_bob.Id);
        _group.AddMember(_carol.Id);
        _store.Groups.Add(_group);

        _currentUser = new FakeCurrentUser(_alice.Id);
    }

    private CreateExpenseHandler Create() => new(
        new FakeGroupRepository(_store), new FakeExpenseRepository(_store), _currentUser, _store);

    private UpdateExpenseHandler Update() => new(
        new FakeExpenseRepository(_store), new FakeGroupRepository(_store), _currentUser, _store);

    private Task<CreateExpenseResult> BobPaysDinner()
    {
        _currentUser.UserId = _bob.Id;
        var result = Create().HandleAsync(new CreateExpenseCommand(
            _group.Id, _bob.Id, "Dinner", 300m, SplitType.Equal,
            [new(_alice.Id), new(_bob.Id)]));
        return result;
    }

    [Fact]
    public async Task Payer_can_change_amount_and_people()
    {
        var created = await BobPaysDinner();

        var result = await Update().HandleAsync(new UpdateExpenseCommand(
            created.Id, _bob.Id, "  Dinner + drinks ", 450m, SplitType.Equal,
            [new(_bob.Id), new(_carol.Id), new(_alice.Id)]));

        Assert.Equal("Dinner + drinks", result.Description);
        Assert.Equal(450m, result.Amount);
        Assert.Equal(3, result.Splits.Count);
        Assert.All(result.Splits, x => Assert.Equal(150m, x.Amount));
        Assert.Equal(created.CreatedAt, result.CreatedAt);
    }

    [Fact]
    public async Task Person_taken_out_of_the_split_loses_their_share()
    {
        var created = await BobPaysDinner();

        var result = await Update().HandleAsync(new UpdateExpenseCommand(
            created.Id, _bob.Id, "Dinner", 300m, SplitType.Exact,
            [new(_bob.Id, 100m), new(_carol.Id, 200m)]));

        Assert.DoesNotContain(result.Splits, x => x.UserId == _alice.Id);
        Assert.Equal(200m, result.Splits.Single(x => x.UserId == _carol.Id).Amount);

        var stored = _store.Expenses.Single();
        Assert.Equal(2, stored.Splits.Count);
        Assert.Equal(SplitType.Exact, stored.SplitType);
    }

    [Fact]
    public async Task Group_creator_can_edit_someone_elses_expense()
    {
        var created = await BobPaysDinner();
        _currentUser.UserId = _alice.Id;

        var result = await Update().HandleAsync(new UpdateExpenseCommand(
            created.Id, _carol.Id, "Dinner", 300m, SplitType.Equal,
            [new(_alice.Id), new(_bob.Id)]));

        Assert.Equal(_carol.Id, result.PaidByUserId);
    }

    [Fact]
    public async Task Other_member_cannot_edit()
    {
        var created = await BobPaysDinner();
        _currentUser.UserId = _carol.Id;

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            Update().HandleAsync(new UpdateExpenseCommand(
                created.Id, _bob.Id, "Dinner", 1m, SplitType.Equal, [new(_bob.Id)])));

        Assert.Equal(300m, _store.Expenses.Single().Amount);
    }

    [Fact]
    public async Task Cannot_add_someone_outside_the_group()
    {
        var created = await BobPaysDinner();

        await Assert.ThrowsAsync<ValidationException>(() =>
            Update().HandleAsync(new UpdateExpenseCommand(
                created.Id, _bob.Id, "Dinner", 300m, SplitType.Equal,
                [new(_bob.Id), new(_dave.Id)])));
    }

    [Fact]
    public async Task Missing_expense_is_not_found()
    {
        await Assert.ThrowsAsync<NotFoundException>(() =>
            Update().HandleAsync(new UpdateExpenseCommand(
                Guid.NewGuid(), _alice.Id, "x", 1m, SplitType.Equal, [new(_alice.Id)])));
    }

    [Fact]
    public void Domain_rejects_splits_that_do_not_add_up()
    {
        var expense = new Expense(_group.Id, _alice.Id, "Taxi", 100m, SplitType.Equal);
        expense.AddSplit(_alice.Id, 100m);

        Assert.Throws<ExpenseValidationException>(() =>
            expense.Update(_alice.Id, "Taxi", 100m, SplitType.Exact,
                [(_alice.Id, 40m), (_bob.Id, 50m)]));

        // Nothing changed.
        Assert.Equal(100m, expense.Splits.Single().Amount);
    }

    // ---------- Personal expenses ----------

    private CreatePersonalExpenseHandler CreatePersonal(User as_) =>
        new(new FakePersonalExpenseRepository(_store), new FakeCurrentUser(as_.Id), _store);

    private UpdatePersonalExpenseHandler UpdatePersonal(User as_) =>
        new(new FakePersonalExpenseRepository(_store), new FakeCurrentUser(as_.Id), _store);

    [Fact]
    public async Task Personal_expense_can_be_edited()
    {
        var created = await CreatePersonal(_alice).HandleAsync(new("Tea", 20m, "Food", null, Today));

        var result = await UpdatePersonal(_alice).HandleAsync(new(
            created.Id, " Petrol ", 500m, "transport", "full tank", Today.AddDays(-2)));

        Assert.Equal("Petrol", result.Description);
        Assert.Equal(500m, result.Amount);
        Assert.Equal("Transport", result.Category);
        Assert.Equal("full tank", result.Notes);
        Assert.Equal(Today.AddDays(-2), result.Date);
        Assert.Equal(created.Id, _store.PersonalExpenses.Single().Id);
    }

    [Fact]
    public async Task Someone_elses_personal_expense_is_not_found()
    {
        var created = await CreatePersonal(_alice).HandleAsync(new("Tea", 20m, "Food", null, Today));

        await Assert.ThrowsAsync<NotFoundException>(() =>
            UpdatePersonal(_bob).HandleAsync(new(created.Id, "Mine now", 1m, "Food", null, Today)));

        Assert.Equal("Tea", _store.PersonalExpenses.Single().Description);
    }

    [Fact]
    public async Task Personal_edit_rejects_future_date()
    {
        var created = await CreatePersonal(_alice).HandleAsync(new("Tea", 20m, "Food", null, Today));

        await Assert.ThrowsAsync<ExpenseValidationException>(() =>
            UpdatePersonal(_alice).HandleAsync(new(created.Id, "Tea", 20m, "Food", null, Today.AddDays(5))));
    }
}
