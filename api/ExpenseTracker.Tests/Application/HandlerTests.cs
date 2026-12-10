using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Application.Features.Expenses.CreateExpense;
using ExpenseTracker.Application.Features.Expenses.DeleteExpense;
using ExpenseTracker.Application.Features.Groups.GetGroup;
using ExpenseTracker.Application.Features.Groups.GetUserGroups;
using ExpenseTracker.Application.Features.Groups.RemoveMember;
using ExpenseTracker.Application.Features.Settlements.CreateSettlement;
using ExpenseTracker.Application.Features.Users.LookupUser;
using ExpenseTracker.Domain.Entities;
using ExpenseTracker.Domain.Enums;
using ExpenseTracker.Domain.Exceptions;

namespace ExpenseTracker.Tests.Application;

public class HandlerTests
{
    private readonly FakeStore _store = new();
    private readonly User _alice;
    private readonly User _bob;
    private readonly User _carol;
    private readonly Group _group;
    private readonly FakeCurrentUser _currentUser;

    public HandlerTests()
    {
        _alice = _store.AddUser("Alice");
        _bob = _store.AddUser("Bob");
        _carol = _store.AddUser("Carol");

        _group = new Group("Trip", _alice.Id);
        _group.AddMember(_bob.Id);
        _store.Groups.Add(_group);

        _currentUser = new FakeCurrentUser(_alice.Id);
    }

    private CreateExpenseHandler CreateExpense() => new(
        new FakeGroupRepository(_store), new FakeExpenseRepository(_store), _currentUser, _store);

    private CreateSettlementHandler CreateSettlement() => new(
        new FakeGroupRepository(_store), new FakeExpenseRepository(_store),
        new FakeSettlementRepository(_store), _currentUser, _store);

    private RemoveMemberHandler RemoveMember() => new(
        new FakeGroupRepository(_store), new FakeExpenseRepository(_store),
        new FakeSettlementRepository(_store), _currentUser, _store);

    private DeleteExpenseHandler DeleteExpense() => new(
        new FakeExpenseRepository(_store), new FakeGroupRepository(_store), _currentUser, _store);

    private Task<CreateExpenseResult> AliceSpends(decimal amount) =>
        CreateExpense().HandleAsync(new CreateExpenseCommand(
            _group.Id, _alice.Id, "Dinner", amount, SplitType.Equal,
            [new(_alice.Id), new(_bob.Id)]));

    [Fact]
    public async Task Shares_expense_splits_by_weight()
    {
        // Alice is here with her partner (2 shares), Bob alone (1 share).
        var result = await CreateExpense().HandleAsync(new CreateExpenseCommand(
            _group.Id, _alice.Id, "Cottage", 900m, SplitType.Shares,
            [new(_alice.Id, 2m), new(_bob.Id, 1m)]));

        Assert.Equal("Shares", result.SplitType);
        Assert.Equal(600m, result.Splits.Single(x => x.UserId == _alice.Id).Amount);
        Assert.Equal(300m, result.Splits.Single(x => x.UserId == _bob.Id).Amount);
    }

    [Fact]
    public async Task Percentage_expense_uses_percentages_not_amounts()
    {
        var result = await CreateExpense().HandleAsync(new CreateExpenseCommand(
            _group.Id, _alice.Id, "Hotel", 200m, SplitType.Percentage,
            [new(_alice.Id, 25m), new(_bob.Id, 75m)]));

        Assert.Equal(50m, result.Splits.Single(x => x.UserId == _alice.Id).Amount);
        Assert.Equal(150m, result.Splits.Single(x => x.UserId == _bob.Id).Amount);
    }

    [Fact]
    public async Task Expense_participants_must_be_group_members()
    {
        await Assert.ThrowsAsync<ValidationException>(() =>
            CreateExpense().HandleAsync(new CreateExpenseCommand(
                _group.Id, _alice.Id, "x", 10m, SplitType.Equal,
                [new(_alice.Id), new(_carol.Id)])));
    }

    [Fact]
    public async Task Non_member_cannot_add_expense()
    {
        _currentUser.UserId = _carol.Id;

        await Assert.ThrowsAsync<ForbiddenException>(() => AliceSpends(10m));
    }

    [Fact]
    public async Task Settlement_up_to_debt_is_recorded()
    {
        await AliceSpends(100m); // Bob owes Alice 50

        _currentUser.UserId = _bob.Id;
        await CreateSettlement().HandleAsync(
            new CreateSettlementCommand(_group.Id, _bob.Id, _alice.Id, 50m));

        Assert.Single(_store.Settlements);

        await Assert.ThrowsAsync<InvalidSettlementException>(() =>
            CreateSettlement().HandleAsync(
                new CreateSettlementCommand(_group.Id, _bob.Id, _alice.Id, 0.01m)));
    }

    [Fact]
    public async Task Member_with_balance_cannot_be_removed_until_settled()
    {
        await AliceSpends(100m);

        await Assert.ThrowsAsync<ConflictException>(() =>
            RemoveMember().HandleAsync(new RemoveMemberCommand(_group.Id, _bob.Id)));

        _store.Settlements.Add(new Settlement(_group.Id, _bob.Id, _alice.Id, 50m));

        await RemoveMember().HandleAsync(new RemoveMemberCommand(_group.Id, _bob.Id));
        Assert.False(_group.HasMember(_bob.Id));
    }

    [Fact]
    public async Task Only_creator_can_remove_others_but_anyone_can_leave()
    {
        _group.AddMember(_carol.Id);
        _currentUser.UserId = _bob.Id;

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            RemoveMember().HandleAsync(new RemoveMemberCommand(_group.Id, _carol.Id)));

        await RemoveMember().HandleAsync(new RemoveMemberCommand(_group.Id, _bob.Id));
        Assert.False(_group.HasMember(_bob.Id));
    }

    [Fact]
    public async Task Expense_can_be_deleted_by_payer_or_creator_only()
    {
        _group.AddMember(_carol.Id);
        var expense = await AliceSpends(10m);

        _currentUser.UserId = _carol.Id;
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            DeleteExpense().HandleAsync(new DeleteExpenseCommand(expense.Id)));

        _currentUser.UserId = _alice.Id;
        await DeleteExpense().HandleAsync(new DeleteExpenseCommand(expense.Id));
        Assert.Empty(_store.Expenses);
    }

    [Fact]
    public async Task User_groups_are_scoped_to_the_signed_in_user()
    {
        _store.Groups.Add(new Group("Carol only", _carol.Id));

        var handler = new GetUserGroupsHandler(new FakeGroupRepository(_store), _currentUser);
        var groups = await handler.HandleAsync(new GetUserGroupsQuery());

        Assert.Equal(["Trip"], groups.Select(x => x.Name));
        Assert.Equal(2, groups[0].MemberCount);
    }

    [Fact]
    public async Task Group_details_include_member_names()
    {
        var handler = new GetGroupHandler(
            new FakeGroupRepository(_store), new FakeUserRepository(_store), new FakeExpenseRepository(_store), _currentUser);

        var result = await handler.HandleAsync(new GetGroupQuery(_group.Id));

        Assert.Equal(["Alice", "Bob"], result.Members.Select(x => x.Name).Order());
    }

    [Fact]
    public async Task Lookup_is_case_insensitive_and_exact()
    {
        var handler = new LookupUserHandler(new FakeUserRepository(_store));

        var bob = await handler.HandleAsync(new LookupUserQuery("  BOB@Example.com "));
        Assert.Equal(_bob.Id, bob.Id);

        await Assert.ThrowsAsync<NotFoundException>(() =>
            handler.HandleAsync(new LookupUserQuery("bo")));
    }
}
