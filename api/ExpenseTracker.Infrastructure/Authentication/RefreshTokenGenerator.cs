using ExpenseTracker.Application.Abstractions.Authentication;
using Microsoft.Extensions.Options;
using System.Security.Cryptography;
using System.Text;

namespace ExpenseTracker.Infrastructure.Authentication
{
    internal sealed class RefreshTokenGenerator : IRefreshTokenGenerator
    {
        private readonly JwtOptions _options;

        public RefreshTokenGenerator(IOptions<JwtOptions> options)
        {
            _options = options.Value;
        }

        public TimeSpan Lifetime => TimeSpan.FromDays(_options.RefreshTokenExpirationDays);

        // 64 random bytes from the OS CSPRNG: impossible to guess, so a fast
        // hash (SHA-256) is enough to store it. Passwords need a slow hash
        // because people pick guessable ones; random tokens do not.
        public string Generate() =>
            Convert.ToBase64String(RandomNumberGenerator.GetBytes(64))
                .TrimEnd('=')
                .Replace('+', '-')
                .Replace('/', '_');

        public string Hash(string token) =>
            Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
    }
}
