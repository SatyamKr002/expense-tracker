using ExpenseTracker.Domain.Entities;

namespace ExpenseTracker.Application.Abstractions.Persistence
{
    public interface IRefreshTokenRepository
    {
        /// <summary>Returns the token with this hash, tracked for updates.</summary>
        Task<RefreshToken?> GetByHashAsync(string tokenHash, CancellationToken cancellationToken = default);

        /// <summary>Returns the user's tokens that are not revoked yet, tracked for updates.</summary>
        Task<IReadOnlyList<RefreshToken>> GetUnrevokedByUserIdAsync(Guid userId, CancellationToken cancellationToken = default);

        Task AddAsync(RefreshToken refreshToken, CancellationToken cancellationToken = default);
    }
}
