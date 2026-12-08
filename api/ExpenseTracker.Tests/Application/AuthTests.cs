using ExpenseTracker.Application.Features.Authentication.Common;
using ExpenseTracker.Application.Features.Authentication.Login;
using ExpenseTracker.Application.Features.Authentication.Logout;
using ExpenseTracker.Application.Features.Authentication.Refresh;
using ExpenseTracker.Application.Features.Authentication.Register;
using ExpenseTracker.Domain.Entities;

namespace ExpenseTracker.Tests.Application;

public class AuthTests
{
    private readonly FakeStore _store = new();
    private readonly FakeRefreshTokenGenerator _generator = new();

    private AuthSessionIssuer Issuer() => new(
        new FakeTokenProvider(), _generator, new FakeRefreshTokenRepository(_store));

    private RegisterHandler Register() => new(
        new FakeUserRepository(_store), new FakePasswordHasher(), Issuer(), _store);

    private LoginHandler Login() => new(
        new FakeUserRepository(_store), new FakePasswordHasher(), Issuer(), _store);

    private RefreshTokenHandler Refresh() => new(
        new FakeRefreshTokenRepository(_store), _generator,
        new FakeUserRepository(_store), Issuer(), _store);

    private LogoutHandler Logout() => new(
        new FakeRefreshTokenRepository(_store), _generator, _store);

    private Task<AuthResult> SignUpAlice() =>
        Register().HandleAsync(new RegisterCommand("Alice", "alice@example.com", "Password123!"));

    [Fact]
    public async Task Register_and_login_issue_a_refresh_token_stored_only_as_hash()
    {
        var registered = await SignUpAlice();
        var loggedIn = await Login().HandleAsync(new LoginCommand("ALICE@example.com", "Password123!"));

        Assert.NotEmpty(registered.AccessToken);
        Assert.NotEqual(registered.RefreshToken, loggedIn.RefreshToken);
        Assert.Equal(2, _store.RefreshTokens.Count);
        Assert.DoesNotContain(_store.RefreshTokens, t =>
            t.TokenHash == registered.RefreshToken || t.TokenHash == loggedIn.RefreshToken);
        Assert.All(_store.RefreshTokens, t => Assert.True(t.IsActive(DateTime.UtcNow)));
    }

    [Fact]
    public async Task Wrong_password_issues_no_tokens()
    {
        await SignUpAlice();

        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            Login().HandleAsync(new LoginCommand("alice@example.com", "nope")));

        Assert.Single(_store.RefreshTokens);
    }

    [Fact]
    public async Task Refresh_rotates_the_token()
    {
        var session = await SignUpAlice();

        var refreshed = await Refresh().HandleAsync(session.RefreshToken);

        Assert.NotEqual(session.RefreshToken, refreshed.RefreshToken);
        Assert.NotEqual(session.AccessToken, refreshed.AccessToken);
        Assert.Equal(session.UserId, refreshed.UserId);

        var old = _store.RefreshTokens.Single(t => t.TokenHash == _generator.Hash(session.RefreshToken));
        var current = _store.RefreshTokens.Single(t => t.TokenHash == _generator.Hash(refreshed.RefreshToken));
        Assert.True(old.IsRevoked);
        Assert.Equal(current.Id, old.ReplacedByTokenId);
        Assert.True(current.IsActive(DateTime.UtcNow));

        // The new token keeps working.
        await Refresh().HandleAsync(refreshed.RefreshToken);
    }

    [Fact]
    public async Task Reusing_a_rotated_token_revokes_every_session_of_the_user()
    {
        var phone = await SignUpAlice();
        var laptop = await Login().HandleAsync(new LoginCommand("alice@example.com", "Password123!"));
        var phoneRefreshed = await Refresh().HandleAsync(phone.RefreshToken);

        // Someone replays the phone's old token.
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            Refresh().HandleAsync(phone.RefreshToken));

        Assert.All(_store.RefreshTokens, t => Assert.True(t.IsRevoked));
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            Refresh().HandleAsync(phoneRefreshed.RefreshToken));
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            Refresh().HandleAsync(laptop.RefreshToken));
    }

    [Fact]
    public async Task Expired_token_is_rejected()
    {
        var user = _store.AddUser("Bob");
        var created = DateTime.UtcNow.AddDays(-8);
        _store.RefreshTokens.Add(new RefreshToken(user.Id, _generator.Hash("old"), created, created.AddDays(7)));

        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => Refresh().HandleAsync("old"));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("not-a-real-token")]
    public async Task Missing_or_unknown_token_is_rejected(string? token)
    {
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => Refresh().HandleAsync(token));
    }

    [Fact]
    public async Task Logout_revokes_the_token_and_ignores_unknown_ones()
    {
        var session = await SignUpAlice();

        await Logout().HandleAsync(session.RefreshToken);
        await Logout().HandleAsync(session.RefreshToken);
        await Logout().HandleAsync("unknown");
        await Logout().HandleAsync(null);

        Assert.True(_store.RefreshTokens.Single().IsRevoked);
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            Refresh().HandleAsync(session.RefreshToken));
    }
}
