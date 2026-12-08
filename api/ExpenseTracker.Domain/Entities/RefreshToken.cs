namespace ExpenseTracker.Domain.Entities
{
    /// <summary>
    /// A long-lived token that can be exchanged for a new access token.
    /// Only a hash of the token is stored, so a database leak does not
    /// hand out working tokens. Every use rotates the token: the old one is
    /// revoked and points at its replacement.
    /// </summary>
    public class RefreshToken
    {
        public Guid Id { get; private set; }
        public Guid UserId { get; private set; }
        public string TokenHash { get; private set; } = string.Empty;
        public DateTime CreatedAt { get; private set; }
        public DateTime ExpiresAt { get; private set; }
        public DateTime? RevokedAt { get; private set; }
        public Guid? ReplacedByTokenId { get; private set; }

        private RefreshToken() { }

        public RefreshToken(Guid userId, string tokenHash, DateTime createdAt, DateTime expiresAt)
        {
            if (userId == Guid.Empty)
                throw new ArgumentException("User is required.", nameof(userId));

            if (string.IsNullOrWhiteSpace(tokenHash))
                throw new ArgumentException("Token hash is required.", nameof(tokenHash));

            if (expiresAt <= createdAt)
                throw new ArgumentException("Expiry must be after creation.", nameof(expiresAt));

            Id = Guid.NewGuid();
            UserId = userId;
            TokenHash = tokenHash;
            CreatedAt = createdAt;
            ExpiresAt = expiresAt;
        }

        public bool IsRevoked => RevokedAt is not null;

        public bool IsExpired(DateTime now) => now >= ExpiresAt;

        public bool IsActive(DateTime now) => !IsRevoked && !IsExpired(now);

        /// <summary>Revokes the token. Revoking twice keeps the first revocation.</summary>
        public void Revoke(DateTime now, Guid? replacedByTokenId = null)
        {
            if (IsRevoked)
                return;

            RevokedAt = now;
            ReplacedByTokenId = replacedByTokenId;
        }
    }
}
