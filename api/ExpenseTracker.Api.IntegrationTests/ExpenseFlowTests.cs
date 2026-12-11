using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace ExpenseTracker.Api.IntegrationTests;

[Collection(ApiCollection.Name)]
public class ExpenseFlowTests(ApiFactory factory)
{
    private static async Task<HttpResponseMessage> AddEqualExpenseAsync(
        TestUser by, Guid groupId, decimal amount, string description, params TestUser[] participants) =>
        await by.Client.PostAsJsonAsync($"/api/groups/{groupId}/expenses", new
        {
            paidByUserId = by.Id,
            description,
            amount,
            splitType = "Equal",
            participants = participants.Select(p => new { userId = p.Id })
        });

    private static decimal BalanceOf(JsonElement balances, TestUser user) =>
        balances.GetProperty("balances").EnumerateArray()
            .Single(b => b.GetProperty("userId").GetGuid() == user.Id)
            .GetProperty("balance").GetDecimal();

    [Fact]
    public async Task Equal_split_expense_updates_balances_and_debts()
    {
        var alice = await TestUser.RegisterAsync(factory, "Alice");
        var bob = await TestUser.RegisterAsync(factory, "Bob");
        var carol = await TestUser.RegisterAsync(factory, "Carol");
        var groupId = await alice.CreateGroupAsync("Dinner", bob, carol);

        var created = await AddEqualExpenseAsync(alice, groupId, 300m, "Pizza", alice, bob, carol);

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var expense = await created.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Equal", expense.GetProperty("splitType").GetString());
        Assert.All(expense.GetProperty("splits").EnumerateArray(), s => Assert.Equal(100m, s.GetProperty("amount").GetDecimal()));

        var balances = await bob.GetJsonAsync($"/api/groups/{groupId}/balances");
        Assert.Equal(200m, BalanceOf(balances, alice));
        Assert.Equal(-100m, BalanceOf(balances, bob));
        Assert.Equal(-100m, BalanceOf(balances, carol));

        var debts = balances.GetProperty("debts").EnumerateArray().ToList();
        Assert.Equal(2, debts.Count);
        Assert.All(debts, d =>
        {
            Assert.Equal(alice.Id, d.GetProperty("toUserId").GetGuid());
            Assert.Equal(100m, d.GetProperty("amount").GetDecimal());
        });
    }

    [Fact]
    public async Task A_settlement_clears_a_debt_and_deleting_it_brings_the_debt_back()
    {
        var alice = await TestUser.RegisterAsync(factory, "Alice");
        var bob = await TestUser.RegisterAsync(factory, "Bob");
        var groupId = await alice.CreateGroupAsync("Cab", bob);
        await AddEqualExpenseAsync(alice, groupId, 500m, "Cab to airport", alice, bob);

        var settle = await bob.Client.PostAsJsonAsync($"/api/groups/{groupId}/settlements",
            new { paidByUserId = bob.Id, paidToUserId = alice.Id, amount = 250m });

        Assert.Equal(HttpStatusCode.Created, settle.StatusCode);
        var settlementId = (await settle.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        var settled = await alice.GetJsonAsync($"/api/groups/{groupId}/balances");
        Assert.Equal(0m, BalanceOf(settled, bob));
        Assert.Empty(settled.GetProperty("debts").EnumerateArray());

        var undo = await bob.Client.DeleteAsync($"/api/settlements/{settlementId}");

        Assert.Equal(HttpStatusCode.NoContent, undo.StatusCode);
        var reopened = await alice.GetJsonAsync($"/api/groups/{groupId}/balances");
        Assert.Equal(-250m, BalanceOf(reopened, bob));
    }

    [Fact]
    public async Task Group_expenses_are_paged()
    {
        var alice = await TestUser.RegisterAsync(factory, "Alice");
        var groupId = await alice.CreateGroupAsync("Monthly");
        for (var i = 1; i <= 25; i++)
            (await AddEqualExpenseAsync(alice, groupId, i, $"Item {i}", alice)).EnsureSuccessStatusCode();

        var page2 = await alice.GetJsonAsync($"/api/groups/{groupId}/expenses?page=2&pageSize=10");
        var page3 = await alice.GetJsonAsync($"/api/groups/{groupId}/expenses?page=3&pageSize=10");
        var page1 = await alice.GetJsonAsync($"/api/groups/{groupId}/expenses?page=1&pageSize=10");

        Assert.Equal(25, page2.GetProperty("totalCount").GetInt32());
        Assert.Equal(10, page2.GetProperty("items").GetArrayLength());
        Assert.True(page2.GetProperty("hasMore").GetBoolean());
        Assert.Equal(5, page3.GetProperty("items").GetArrayLength());
        Assert.False(page3.GetProperty("hasMore").GetBoolean());

        var ids = new[] { page1, page2, page3 }
            .SelectMany(p => p.GetProperty("items").EnumerateArray())
            .Select(e => e.GetProperty("id").GetGuid())
            .ToList();
        Assert.Equal(25, ids.Distinct().Count());
    }

    [Fact]
    public async Task Editing_an_expense_recalculates_balances()
    {
        var alice = await TestUser.RegisterAsync(factory, "Alice");
        var bob = await TestUser.RegisterAsync(factory, "Bob");
        var groupId = await alice.CreateGroupAsync("Groceries", bob);
        var created = await AddEqualExpenseAsync(alice, groupId, 100m, "Veggies", alice, bob);
        var expenseId = (await created.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();

        var updated = await alice.Client.PutAsJsonAsync($"/api/expenses/{expenseId}", new
        {
            paidByUserId = alice.Id,
            description = "Veggies and fruit",
            amount = 400m,
            splitType = "Exact",
            participants = new[] { new { userId = alice.Id, value = (decimal?)100m }, new { userId = bob.Id, value = (decimal?)300m } }
        });

        Assert.Equal(HttpStatusCode.OK, updated.StatusCode);
        var balances = await bob.GetJsonAsync($"/api/groups/{groupId}/balances");
        Assert.Equal(-300m, BalanceOf(balances, bob));
    }
}
