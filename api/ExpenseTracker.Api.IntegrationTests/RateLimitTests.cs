using System.Net;
using System.Net.Http.Json;

namespace ExpenseTracker.Api.IntegrationTests;

public class LowAuthLimitFactory : ApiFactory
{
    protected override int AuthRequestsPerMinute => 3;
}

public class RateLimitTests(LowAuthLimitFactory factory) : IClassFixture<LowAuthLimitFactory>
{
    [Fact]
    public async Task Too_many_sign_in_attempts_get_429_with_retry_after()
    {
        var client = factory.CreateApiClient();
        var attempt = () => client.PostAsJsonAsync("/api/auth/login", new { email = "nobody@example.com", password = "WrongPassword1!" });

        for (var i = 0; i < 3; i++)
            Assert.Equal(HttpStatusCode.Unauthorized, (await attempt()).StatusCode);

        var blocked = await attempt();

        Assert.Equal(HttpStatusCode.TooManyRequests, blocked.StatusCode);
        Assert.Equal(TimeSpan.FromSeconds(60), blocked.Headers.RetryAfter?.Delta);
        Assert.Contains("sign-in attempts", await blocked.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Health_checks_are_not_rate_limited()
    {
        var client = factory.CreateApiClient();

        for (var i = 0; i < 10; i++)
            Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/health/live")).StatusCode);
    }
}
