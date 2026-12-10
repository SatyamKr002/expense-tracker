using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Application.Common.Paging;
using ExpenseTracker.Application.Features.Expenses.GetGroupExpenses;
using ExpenseTracker.Application.Features.Groups.GetGroup;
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
}
