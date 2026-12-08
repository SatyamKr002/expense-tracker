namespace ExpenseTracker.Application.Features.Authentication.Common
{
    /// <summary>
    /// What login, register and refresh hand back. The API returns the
    /// access token in the body and puts the refresh token in an HttpOnly
    /// cookie, so the refresh token never reaches JavaScript.
    /// </summary>
    public sealed record AuthResult(
        Guid UserId,
        string Name,
        string Email,
        string AccessToken,
        string RefreshToken,
        DateTime RefreshTokenExpiresAt);
}
