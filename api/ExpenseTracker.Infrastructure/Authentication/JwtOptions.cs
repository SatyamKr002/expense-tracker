using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Infrastructure.Authentication
{
    public sealed class JwtOptions
    {
        public const string SectionName = "Jwt";

        public string Issuer { get; init; } = string.Empty;

        public string Audience { get; init; } = string.Empty;

        public string SecretKey { get; init; } = string.Empty;

        /// <summary>Access token lifetime. Keep it short: an access token cannot be revoked.</summary>
        public int ExpirationMinutes { get; init; } = 15;

        /// <summary>Refresh token lifetime; the user stays signed in this long without activity.</summary>
        public int RefreshTokenExpirationDays { get; init; } = 7;
    }
}
