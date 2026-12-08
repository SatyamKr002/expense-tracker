namespace ExpenseTracker.Application.Abstractions.Authentication
{
    public interface IRefreshTokenGenerator
    {
        /// <summary>How long a new refresh token stays valid.</summary>
        TimeSpan Lifetime { get; }

        /// <summary>Creates a new random, URL-safe token. This value goes to the client only.</summary>
        string Generate();

        /// <summary>One-way hash of a token. Only the hash is stored.</summary>
        string Hash(string token);
    }
}
