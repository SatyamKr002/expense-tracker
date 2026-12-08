namespace ExpenseTracker.Api.Contracts.Authentication
{
    /// <summary>The refresh token is not here: it travels in an HttpOnly cookie.</summary>
    public sealed record AuthResponse(
        Guid UserId,
        string Name,
        string Email,
        string AccessToken);
}
