using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace ExpenseTracker.Api.IntegrationTests;

public sealed record TestUser(Guid Id, string Name, string Email, string AccessToken, HttpClient Client)
{
    public const string Password = "Password123!";

    public static async Task<TestUser> RegisterAsync(ApiFactory factory, string name = "Alice")
    {
        var client = factory.CreateApiClient();
        var email = $"{name.ToLowerInvariant()}.{Guid.NewGuid():N}@example.com";

        var response = await client.PostAsJsonAsync("/api/auth/register", new { name, email, password = Password });
        response.EnsureSuccessStatusCode();
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();

        var token = body.GetProperty("accessToken").GetString()!;
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        return new TestUser(body.GetProperty("userId").GetGuid(), name, email, token, client);
    }

    public async Task<Guid> CreateGroupAsync(string name, params TestUser[] members)
    {
        var response = await Client.PostAsJsonAsync("/api/groups", new { name });
        Assert.Equal(System.Net.HttpStatusCode.Created, response.StatusCode);
        var groupId = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();

        foreach (var member in members)
        {
            var added = await Client.PostAsJsonAsync($"/api/groups/{groupId}/members", new { userId = member.Id });
            added.EnsureSuccessStatusCode();
        }

        return groupId;
    }

    public async Task<JsonElement> GetJsonAsync(string url)
    {
        var response = await Client.GetAsync(url);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }
}
