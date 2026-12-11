using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace ExpenseTracker.Api.IntegrationTests;

[Collection(ApiCollection.Name)]
public class AuthTests(ApiFactory factory)
{
    private const string RefreshCookie = "et_refresh";

    private HttpClient ClientWithoutCookies() =>
        factory.CreateClient(new() { BaseAddress = new Uri("https://localhost"), HandleCookies = false });

    private static string? ReadRefreshCookie(HttpResponseMessage response) =>
        response.Headers.TryGetValues("Set-Cookie", out var cookies)
            ? cookies.FirstOrDefault(c => c.StartsWith(RefreshCookie + "="))
            : null;

    private static string CookieValue(string setCookie) => setCookie.Split(';')[0];

    private static HttpRequestMessage RefreshRequest(string? cookie, bool withCsrfHeader = true)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh");
        if (cookie is not null) request.Headers.Add("Cookie", cookie);
        if (withCsrfHeader) request.Headers.Add("X-Requested-With", "XMLHttpRequest");
        return request;
    }

    private async Task<(string Email, string Cookie)> RegisterAsync(HttpClient client)
    {
        var email = $"auth.{Guid.NewGuid():N}@example.com";
        var response = await client.PostAsJsonAsync("/api/auth/register", new { name = "Asha", email, password = TestUser.Password });
        response.EnsureSuccessStatusCode();
        return (email, CookieValue(ReadRefreshCookie(response)!));
    }

    [Fact]
    public async Task Register_returns_an_access_token_and_a_locked_down_refresh_cookie()
    {
        var client = ClientWithoutCookies();
        var email = $"new.{Guid.NewGuid():N}@example.com";

        var response = await client.PostAsJsonAsync("/api/auth/register", new { name = "Asha", email, password = TestUser.Password });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(email, body.GetProperty("email").GetString());
        Assert.False(string.IsNullOrEmpty(body.GetProperty("accessToken").GetString()));
        Assert.False(body.TryGetProperty("refreshToken", out _));

        var cookie = ReadRefreshCookie(response)!.ToLowerInvariant();
        Assert.Contains("httponly", cookie);
        Assert.Contains("secure", cookie);
        Assert.Contains("samesite=strict", cookie);
        Assert.Contains("path=/api/auth", cookie);
    }

    [Fact]
    public async Task Register_with_an_email_that_is_taken_is_a_conflict()
    {
        var client = ClientWithoutCookies();
        var (email, _) = await RegisterAsync(client);

        var response = await client.PostAsJsonAsync("/api/auth/register", new { name = "Other", email, password = TestUser.Password });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task Login_checks_the_password()
    {
        var client = ClientWithoutCookies();
        var (email, _) = await RegisterAsync(client);

        var wrong = await client.PostAsJsonAsync("/api/auth/login", new { email, password = "WrongPassword1!" });
        var right = await client.PostAsJsonAsync("/api/auth/login", new { email = email.ToUpperInvariant(), password = TestUser.Password });

        Assert.Equal(HttpStatusCode.Unauthorized, wrong.StatusCode);
        Assert.Equal(HttpStatusCode.OK, right.StatusCode);
        Assert.NotNull(ReadRefreshCookie(right));
    }

    [Fact]
    public async Task Protected_endpoints_need_a_valid_access_token()
    {
        var client = ClientWithoutCookies();

        var noToken = await client.GetAsync("/api/users/me");

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", "not-a-real-token");
        var badToken = await client.GetAsync("/api/users/me");

        Assert.Equal(HttpStatusCode.Unauthorized, noToken.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, badToken.StatusCode);
    }

    [Fact]
    public async Task Access_token_identifies_the_user()
    {
        var alice = await TestUser.RegisterAsync(factory, "Alice");

        var me = await alice.GetJsonAsync("/api/users/me");

        Assert.Equal(alice.Id, me.GetProperty("id").GetGuid());
        Assert.Equal(alice.Email, me.GetProperty("email").GetString());
    }

    [Fact]
    public async Task Refresh_requires_the_csrf_header()
    {
        var client = ClientWithoutCookies();
        var (_, cookie) = await RegisterAsync(client);

        var response = await client.SendAsync(RefreshRequest(cookie, withCsrfHeader: false));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Refresh_rotates_the_cookie_and_returns_a_working_access_token()
    {
        var client = ClientWithoutCookies();
        var (_, cookie) = await RegisterAsync(client);

        var response = await client.SendAsync(RefreshRequest(cookie));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var rotated = CookieValue(ReadRefreshCookie(response)!);
        Assert.NotEqual(cookie, rotated);

        var token = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("accessToken").GetString();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/users/me")).StatusCode);
    }

    [Fact]
    public async Task Reusing_an_old_refresh_cookie_signs_the_user_out_everywhere()
    {
        var client = ClientWithoutCookies();
        var (_, original) = await RegisterAsync(client);
        var rotated = CookieValue(ReadRefreshCookie(await client.SendAsync(RefreshRequest(original)))!);

        var reuse = await client.SendAsync(RefreshRequest(original));
        var afterTheft = await client.SendAsync(RefreshRequest(rotated));

        Assert.Equal(HttpStatusCode.Unauthorized, reuse.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, afterTheft.StatusCode);
    }

    [Fact]
    public async Task Logout_revokes_the_refresh_cookie()
    {
        var client = ClientWithoutCookies();
        var (_, cookie) = await RegisterAsync(client);

        var logout = new HttpRequestMessage(HttpMethod.Post, "/api/auth/logout");
        logout.Headers.Add("Cookie", cookie);
        logout.Headers.Add("X-Requested-With", "XMLHttpRequest");
        var loggedOut = await client.SendAsync(logout);

        var refresh = await client.SendAsync(RefreshRequest(cookie));

        Assert.Equal(HttpStatusCode.NoContent, loggedOut.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, refresh.StatusCode);
    }
}
