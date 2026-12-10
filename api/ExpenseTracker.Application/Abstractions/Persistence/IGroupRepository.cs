using ExpenseTracker.Domain.Entities;

namespace ExpenseTracker.Application.Abstractions.Persistence
{
    public interface IGroupRepository
    {
        /// <summary>Loads a tracked group with its members (use for reads and updates).</summary>
        Task<Group?> GetByIdWithMembersAsync(Guid id, CancellationToken cancellationToken = default);

        /// <summary>Groups the user belongs to, members included, newest first.</summary>
        Task<IReadOnlyList<Group>> GetByUserIdAsync(Guid userId, CancellationToken cancellationToken = default);

        Task AddAsync(Group group, CancellationToken cancellationToken = default);

        void Remove(Group group);
    }
}
