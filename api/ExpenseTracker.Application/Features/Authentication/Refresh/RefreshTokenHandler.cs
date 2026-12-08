using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Features.Authentication.Common;

namespace ExpenseTracker.Application.Features.Authentication.Refresh
{
    /// <summary>
    /// Exchanges a refresh token for a new access token and a new refresh
    /// token (rotation). If a token that was already revoked is presented,
    /// it has probably been stolen and replayed, so every session of that
    /// user is revoked and they must sign in again.
    /// </summary>
    public sealed class RefreshTokenHandler
    {
        private const string InvalidTokenMessage = "Your session has expired. Please sign in again.";

        private readonly IRefreshTokenRepository _refreshTokenRepository;
        private readonly IRefreshTokenGenerator _refreshTokenGenerator;
        private readonly IUserRepository _userRepository;
        private readonly AuthSessionIssuer _sessionIssuer;
        private readonly IUnitOfWork _unitOfWork;

        public RefreshTokenHandler(
            IRefreshTokenRepository refreshTokenRepository,
            IRefreshTokenGenerator refreshTokenGenerator,
            IUserRepository userRepository,
            AuthSessionIssuer sessionIssuer,
            IUnitOfWork unitOfWork)
        {
            _refreshTokenRepository = refreshTokenRepository;
            _refreshTokenGenerator = refreshTokenGenerator;
            _userRepository = userRepository;
            _sessionIssuer = sessionIssuer;
            _unitOfWork = unitOfWork;
        }

        public async Task<AuthResult> HandleAsync(
            string? refreshToken,
            CancellationToken cancellationToken = default)
        {
            if (string.IsNullOrWhiteSpace(refreshToken))
                throw new UnauthorizedAccessException(InvalidTokenMessage);

            var now = DateTime.UtcNow;

            var storedToken = await _refreshTokenRepository.GetByHashAsync(
                _refreshTokenGenerator.Hash(refreshToken),
                cancellationToken);

            if (storedToken is null)
                throw new UnauthorizedAccessException(InvalidTokenMessage);

            if (storedToken.IsRevoked)
            {
                // Reuse of a revoked token: sign the user out everywhere.
                var userTokens = await _refreshTokenRepository.GetUnrevokedByUserIdAsync(
                    storedToken.UserId,
                    cancellationToken);

                foreach (var token in userTokens)
                    token.Revoke(now);

                await _unitOfWork.SaveChangesAsync(cancellationToken);

                throw new UnauthorizedAccessException(InvalidTokenMessage);
            }

            if (storedToken.IsExpired(now))
                throw new UnauthorizedAccessException(InvalidTokenMessage);

            var user = await _userRepository.GetByIdAsync(storedToken.UserId, cancellationToken)
                ?? throw new UnauthorizedAccessException(InvalidTokenMessage);

            var (result, newToken) = await _sessionIssuer.IssueAsync(user, now, cancellationToken);

            storedToken.Revoke(now, newToken.Id);

            await _unitOfWork.SaveChangesAsync(cancellationToken);

            return result;
        }
    }
}
