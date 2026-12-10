using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Application.Common.Paging;
using ExpenseTracker.Application.Features.Expenses.GetGroupExpenses;
using ExpenseTracker.Application.Features.Groups.DeleteGroup;
using ExpenseTracker.Application.Features.Groups.GetGroup;
using ExpenseTracker.Application.Features.Groups.RenameGroup;
using ExpenseTracker.Application.Features.PersonalExpenses;
using ExpenseTracker.Application.Features.Settlements.DeleteSettlement;
using ExpenseTracker.Domain.Entities;
using ExpenseTracker.Domain.Enums;
using ExpenseTracker.Domain.Exceptions;

namespace ExpenseTracker.Tests.Application;

public class ListsAndGroupAdminTests
{
    private readonly FakeStore _store = new();
    private readonly User _alice;
    private readonly User _bob;
    private readonly User _carol;
    private readonly Group _group;
    private readonly FakeCurrentUser _currentUser;

    public ListsAndGroupAdminTests()
    {
        _alice = _store.AddUser("Alice");
        _bob = _store.AddUser("Bob");
        _carol = _store.AddUser("Carol");

        _group = new Group("Trip", _alice.Id);
        _group.AddMember(_bob.Id);
        _group.AddMember(_carol.Id);
        _store.Groups.Add(_group);

        _currentUser = new FakeCurrentUser(_alice.Id);
    }

    private Expense AddExpense(Guid paidBy, decimal amount, params Guid[] people)
    {
        var expense = new Expense(_group.Id, paidBy, "Thing", amount, SplitType.Exact);
        var each = amount / people.Length;
        foreach (var p in people) expense.AddSplit(p, each);
        _store.Expenses.Add(expense);
        return expense;
    }

    private Settlement AddSettlement(Guid from, Guid to, decimal amount)
    {
        var settlement = new Settlement(_group.Id, from, to, amount);
        _store.Settlements.Add(settlement);
        return settlement;
    }

    private void AddPersonal(User user, string description, decimal amount, string category, DateOnly date, string? notes = null) =>
        _store.PersonalExpenses.Add(new PersonalExpense(user.Id, description, amount, category, notes, date, DateOnly.MaxValue));

    [Fact]
    public async Task Group_expenses_come_in_pages()
    {
        for (var i = 0; i < 5; i++) AddExpense(_alice.Id, 10m, _alice.Id, _bob.Id);
        var handler = new GetGroupExpensesHandler(new FakeExpenseRepository(_store), _currentUser, new FakeGroupRepository(_store));

        var first = await handler.HandleAsync(new(_group.Id, new PageRequest(1, 2)));
        var last = await handler.HandleAsync(new(_group.Id, new PageRequest(3, 2)));

        Assert.Equal(2, first.Items.Count);
        Assert.Equal(5, first.TotalCount);
        Assert.True(first.HasMore);
        Assert.Single(last.Items);
        Assert.False(last.HasMore);
    }

    [Fact]
    public void Page_request_keeps_values_in_range()
    {
        var p = new PageRequest(0, 5000);
        Assert.Equal(1, p.Page);
        Assert.Equal(PageRequest.MaxPageSize, p.PageSize);
        Assert.Equal(PageRequest.DefaultPageSize, new PageRequest(null, null).PageSize);
    }

    [Fact]
    public async Task Group_details_include_total_spent()
    {
        AddExpense(_alice.Id, 100m, _alice.Id, _bob.Id);
        AddExpense(_bob.Id, 50.50m, _bob.Id);

        var result = await new GetGroupHandler(
            new FakeGroupRepository(_store), new FakeUserRepository(_store), new FakeExpenseRepository(_store), _currentUser)
            .HandleAsync(new GetGroupQuery(_group.Id));

        Assert.Equal(2, result.ExpenseCount);
        Assert.Equal(150.50m, result.TotalSpent);
    }

    private GetMyPersonalExpensesHandler ListPersonal(User as_) =>
        new(new FakePersonalExpenseRepository(_store), new FakeCurrentUser(as_.Id));

    [Fact]
    public async Task Personal_list_filters_by_category_month_and_search()
    {
        AddPersonal(_alice, "Coffee", 180m, "Food", new(2026, 12, 9), "Blue Tokai");
        AddPersonal(_alice, "Pizza", 450m, "Food", new(2026, 11, 20));
        AddPersonal(_alice, "Metro", 500m, "Transport", new(2026, 12, 8));
        AddPersonal(_bob, "Bob's coffee", 90m, "Food", new(2026, 12, 9));

        var food = await ListPersonal(_alice).HandleAsync(new(new PageRequest(1, 20), Category: "food"));
        var december = await ListPersonal(_alice).HandleAsync(new(new PageRequest(1, 20), Month: "2026-12"));
        var tokai = await ListPersonal(_alice).HandleAsync(new(new PageRequest(1, 20), Search: "tokai"));

        Assert.Equal(["Coffee", "Pizza"], food.Items.Select(x => x.Description));
        Assert.Equal(["Coffee", "Metro"], december.Items.Select(x => x.Description));
        Assert.Equal(["Coffee"], tokai.Items.Select(x => x.Description));
    }

    [Theory]
    [InlineData("Category", "Snacks")]
    [InlineData("Month", "12-2026")]
    [InlineData("Month", "1999-12")]
    public async Task Personal_list_rejects_bad_filters(string field, string value)
    {
        var query = field == "Category"
            ? new GetMyPersonalExpensesQuery(new PageRequest(1, 20), Category: value)
            : new GetMyPersonalExpensesQuery(new PageRequest(1, 20), Month: value);

        await Assert.ThrowsAsync<ValidationException>(() => ListPersonal(_alice).HandleAsync(query));
    }

    [Fact]
    public async Task Summary_gives_month_total_categories_and_six_months()
    {
        AddPersonal(_alice, "Coffee", 180m, "Food", new(2026, 12, 9));
        AddPersonal(_alice, "Metro", 500m, "Transport", new(2026, 12, 8));
        AddPersonal(_alice, "Lunch", 220m, "Food", new(2026, 12, 1));
        AddPersonal(_alice, "Pizza", 450m, "Food", new(2026, 11, 20));
        AddPersonal(_alice, "Old", 1000m, "Bills", new(2026, 1, 5));
        AddPersonal(_bob, "Bob's", 999m, "Food", new(2026, 12, 9));

        var s = await new GetPersonalSummaryHandler(new FakePersonalExpenseRepository(_store), _currentUser)
            .HandleAsync(new("2026-12", 6));

        Assert.Equal("2026-12", s.Month);
        Assert.Equal(900m, s.Total);
        Assert.Equal(3, s.Count);
        Assert.Equal(450m, s.PreviousMonthTotal);
        Assert.Equal(["Transport", "Food"], s.ByCategory.Select(x => x.Category));
        Assert.Equal(400m, s.ByCategory.Single(x => x.Category == "Food").Total);
        Assert.Equal(["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"], s.Monthly.Select(x => x.Month));
        Assert.Equal([0m, 0m, 0m, 0m, 450m, 900m], s.Monthly.Select(x => x.Total));
        Assert.Equal(2350m, s.AllTimeTotal);
        Assert.Equal(5, s.AllTimeCount);
    }

    private DeleteSettlementHandler DeleteSettlement() => new(
        new FakeSettlementRepository(_store), new FakeGroupRepository(_store), _currentUser, _store);

    [Theory]
    [InlineData("Bob")]
    [InlineData("Carol")]
    [InlineData("Alice")]
    public async Task Payment_can_be_deleted_by_people_in_it_or_creator(string who)
    {
        var s = AddSettlement(_bob.Id, _carol.Id, 50m);
        _currentUser.UserId = who switch { "Bob" => _bob.Id, "Carol" => _carol.Id, _ => _alice.Id };

        await DeleteSettlement().HandleAsync(new(s.Id));

        Assert.Empty(_store.Settlements);
    }

    [Fact]
    public async Task Other_member_cannot_delete_a_payment()
    {
        var s = AddSettlement(_alice.Id, _bob.Id, 50m);
        _currentUser.UserId = _carol.Id;

        await Assert.ThrowsAsync<ForbiddenException>(() => DeleteSettlement().HandleAsync(new(s.Id)));
        Assert.Single(_store.Settlements);
    }

    private RenameGroupHandler Rename() => new(new FakeGroupRepository(_store), _currentUser, _store);

    private DeleteGroupHandler DeleteGroup() => new(
        new FakeGroupRepository(_store), new FakeExpenseRepository(_store),
        new FakeSettlementRepository(_store), _currentUser, _store);

    [Fact]
    public async Task Creator_can_rename_group()
    {
        await Rename().HandleAsync(new(_group.Id, "  Goa 2026 "));
        Assert.Equal("Goa 2026", _group.Name);
    }

    [Fact]
    public async Task Rename_rules()
    {
        await Assert.ThrowsAsync<GroupValidationException>(() => Rename().HandleAsync(new(_group.Id, "   ")));
        await Assert.ThrowsAsync<GroupValidationException>(() => Rename().HandleAsync(new(_group.Id, new string('x', 151))));

        _currentUser.UserId = _bob.Id;
        await Assert.ThrowsAsync<ForbiddenException>(() => Rename().HandleAsync(new(_group.Id, "Bob's group")));
        Assert.Equal("Trip", _group.Name);
    }

    [Fact]
    public async Task Settled_group_can_be_deleted_with_everything_in_it()
    {
        AddExpense(_alice.Id, 100m, _alice.Id, _bob.Id);
        AddSettlement(_bob.Id, _alice.Id, 50m);

        await DeleteGroup().HandleAsync(new(_group.Id));

        Assert.Empty(_store.Groups);
        Assert.Empty(_store.Expenses);
        Assert.Empty(_store.Settlements);
    }

    [Fact]
    public async Task Group_with_open_debts_cannot_be_deleted()
    {
        AddExpense(_alice.Id, 100m, _alice.Id, _bob.Id);

        await Assert.ThrowsAsync<ConflictException>(() => DeleteGroup().HandleAsync(new(_group.Id)));
        Assert.Single(_store.Groups);
    }

    [Fact]
    public async Task Only_creator_can_delete_group()
    {
        _currentUser.UserId = _bob.Id;
        await Assert.ThrowsAsync<ForbiddenException>(() => DeleteGroup().HandleAsync(new(_group.Id)));
    }
}
