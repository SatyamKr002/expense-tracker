using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace ExpenseTracker.Api.IntegrationTests;

[Collection(ApiCollection.Name)]
public class GroupAccessTests(ApiFactory factory)
{
    [Fact]
    public async Task A_new_group_lists_its_creator_and_added_members()
    {
        var alice = await TestUser.RegisterAsync(factory, "Alice");
        var bob = await TestUser.RegisterAsync(factory, "Bob");

        var groupId = await alice.CreateGroupAsync("Goa Trip", bob);

        var group = await alice.GetJsonAsync($"/api/groups/{groupId}");
        var memberIds = group.GetProperty("members").EnumerateArray().Select(m => m.GetProperty("userId").GetGuid());
        Assert.Equal("Goa Trip", group.GetProperty("name").GetString());
        Assert.Equal(new[] { alice.Id, bob.Id }.Order(), memberIds.Order());

        var bobsGroups = await bob.GetJsonAsync("/api/groups");
        Assert.Contains(bobsGroups.EnumerateArray(), g => g.GetProperty("id").GetGuid() == groupId);
    }

    [Fact]
    public async Task Outsiders_cannot_read_or_change_a_group()
    {
        var alice = await TestUser.RegisterAsync(factory, "Alice");
        var mallory = await TestUser.RegisterAsync(factory, "Mallory");
        var groupId = await alice.CreateGroupAsync("Private");

        var read = await mallory.Client.GetAsync($"/api/groups/{groupId}");
        var expenses = await mallory.Client.GetAsync($"/api/groups/{groupId}/expenses");
        var addExpense = await mallory.Client.PostAsJsonAsync($"/api/groups/{groupId}/expenses", new
        {
            paidByUserId = mallory.Id,
            description = "Sneaky",
            amount = 10m,
            splitType = "Equal",
            participants = new[] { new { userId = mallory.Id } }
        });
        var delete = await mallory.Client.DeleteAsync($"/api/groups/{groupId}");

        Assert.Equal(HttpStatusCode.Forbidden, read.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, expenses.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, addExpense.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, delete.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await alice.Client.GetAsync($"/api/groups/{groupId}")).StatusCode);
    }

    [Fact]
    public async Task A_missing_group_is_not_found()
    {
        var alice = await TestUser.RegisterAsync(factory, "Alice");

        var response = await alice.Client.GetAsync($"/api/groups/{Guid.NewGuid()}");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Invalid_input_returns_validation_problem_details()
    {
        var alice = await TestUser.RegisterAsync(factory, "Alice");
        var groupId = await alice.CreateGroupAsync("Flat");

        var response = await alice.Client.PostAsJsonAsync($"/api/groups/{groupId}/expenses", new
        {
            paidByUserId = alice.Id,
            description = "",
            amount = 0m,
            splitType = "Equal",
            participants = new[] { new { userId = alice.Id } }
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        var fields = problem.GetProperty("errors").EnumerateObject().Select(e => e.Name).ToList();
        Assert.Contains(fields, f => f.Equals("Amount", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(fields, f => f.Equals("Description", StringComparison.OrdinalIgnoreCase));
    }
}
