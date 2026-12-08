using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;

namespace ExpenseTracker.Application.Features.Authentication.Logout
{
    /// <summary>
    /// Revokes the refresh token of this session so it can no longer be
    /// used, even if someone copied it. Unknown or already revoked tokens
    /// are ignored: logging out always succeeds.
    /// </summary>
    public sealed class LogoutHandler
    {
        private readonly IRefreshTokenRepository _refreshTokenRepository;
        private readonly IRefreshTokenGenerator _refreshTokenGenerator;
        private readonly IUnitOfWork _unitOfWork;

        public LogoutHandler(
            IRefreshTokenRepository refreshTokenRepository,
            IRefreshTokenGenerator refreshTokenGenerator,
            IUnitOfWork unitOfWork)
        {
            _refreshTokenRepository = refreshTokenRepository;
            _refreshTokenGenerator = refreshTokenGenerator;
            _unitOfWork = unitOfWork;
        }

        public async Task HandleAsync(
            string? refreshToken,
            CancellationToken cancellationToken = default)
        {
            if (string.IsNullOrWhiteSpace(refreshToken))
                return;

            var storedToken = await _refreshTokenRepository.GetByHashAsync(
                _refreshTokenGenerator.Hash(refreshToken),
                cancellationToken);

            if (storedToken is null || storedToken.IsRevoked)
                return;

            storedToken.Revoke(DateTime.UtcNow);

            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }
    }
}
