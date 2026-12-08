using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Domain.Entities;

namespace ExpenseTracker.Application.Features.Authentication.Common
{
    /// <summary>
    /// Creates an access token and a new stored refresh token for a user.
    /// The caller saves the unit of work.
    /// </summary>
    public sealed class AuthSessionIssuer
    {
        private readonly ITokenProvider _tokenProvider;
        private readonly IRefreshTokenGenerator _refreshTokenGenerator;
        private readonly IRefreshTokenRepository _refreshTokenRepository;

        public AuthSessionIssuer(
            ITokenProvider tokenProvider,
            IRefreshTokenGenerator refreshTokenGenerator,
            IRefreshTokenRepository refreshTokenRepository)
        {
            _tokenProvider = tokenProvider;
            _refreshTokenGenerator = refreshTokenGenerator;
            _refreshTokenRepository = refreshTokenRepository;
        }

        public async Task<(AuthResult Result, RefreshToken StoredToken)> IssueAsync(
            User user,
            DateTime now,
            CancellationToken cancellationToken = default)
        {
            var refreshToken = _refreshTokenGenerator.Generate();

            var storedToken = new RefreshToken(
                user.Id,
                _refreshTokenGenerator.Hash(refreshToken),
                now,
                now.Add(_refreshTokenGenerator.Lifetime));

            await _refreshTokenRepository.AddAsync(storedToken, cancellationToken);

            var result = new AuthResult(
                user.Id,
                user.Name,
                user.Email,
                _tokenProvider.Create(user),
                refreshToken,
                storedToken.ExpiresAt);

            return (result, storedToken);
        }
    }
}
