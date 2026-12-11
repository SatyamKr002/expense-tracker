using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace ExpenseTracker.Api.IntegrationTests;

[Collection(ApiCollection.Name)]
public class PersonalExpenseTests(ApiFactory factory)
{
    private static async Task<Guid> AddAsync(TestUser user, string description, decimal amount, string category, string date)
    {
        var response = await user.Client.PostAsJsonAsync("/api/personal-expenses",
            new { description, amount, category, notes = (string?)null, date });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    [Fact]
    public async Task Each_user_sees_only_their_own_expenses()
    {
        var alice = await TestUser.RegisterAsync(factory, "Alice");
        var bob = await TestUser.RegisterAsync(factory, "Bob");
        var alicesCoffee = await AddAsync(alice, "Coffee", 180m, "Food", "2026-11-03");

        var bobsList = await bob.GetJsonAsync("/api/personal-expenses");
        var edit = await bob.Client.PutAsJsonAsync($"/api/personal-expenses/{alicesCoffee}",
            new { description = "Mine now", amount = 1m, category = "Food", notes = (string?)null, date = "2026-11-03" });
        var delete = await bob.Client.DeleteAsync($"/api/personal-expenses/{alicesCoffee}");

        Assert.Equal(0, bobsList.GetProperty("totalCount").GetInt32());
        Assert.Equal(HttpStatusCode.NotFound, edit.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, delete.StatusCode);
        Assert.Equal(1, (await alice.GetJsonAsync("/api/personal-expenses")).GetProperty("totalCount").GetInt32());
    }

    [Fact]
    public async Task List_filters_by_month_and_category()
    {
        var alice = await TestUser.RegisterAsync(factory, "Alice");
        await AddAsync(alice, "Groceries", 900m, "Food", "2026-11-05");
        await AddAsync(alice, "Metro card", 500m, "Transport", "2026-11-20");
        await AddAsync(alice, "Dinner", 1200m, "Food", "2026-12-01");

        var november = await alice.GetJsonAsync("/api/personal-expenses?month=2026-11");
        var novemberFood = await alice.GetJsonAsync("/api/personal-expenses?month=2026-11&category=food");

        Assert.Equal(2, november.GetProperty("totalCount").GetInt32());
        var food = Assert.Single(novemberFood.GetProperty("items").EnumerateArray());
        Assert.Equal("Groceries", food.GetProperty("description").GetString());
    }

    [Fact]
    public async Task Unknown_category_is_rejected()
    {
        var alice = await TestUser.RegisterAsync(factory, "Alice");

        var create = await alice.Client.PostAsJsonAsync("/api/personal-expenses",
            new { description = "Thing", amount = 10m, category = "Spaceships", notes = (string?)null, date = "2026-11-01" });
        var filter = await alice.Client.GetAsync("/api/personal-expenses?category=Spaceships");

        Assert.Equal(HttpStatusCode.BadRequest, create.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, filter.StatusCode);
    }
}
