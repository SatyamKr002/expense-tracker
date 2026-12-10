using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Domain.Entities;
using ExpenseTracker.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.Infrastructure.Repositories
{
    internal sealed class GroupRepository : IGroupRepository
    {
        private readonly AppDbContext _dbContext;

        public GroupRepository(AppDbContext dbContext)
        {
            _dbContext = dbContext;
        }

        public async Task<Group?> GetByIdWithMembersAsync(Guid id, CancellationToken cancellationToken = default)
        {
            return await _dbContext.Groups
                .Include(x => x.Members)
                .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        }

        public async Task<IReadOnlyList<Group>> GetByUserIdAsync(Guid userId, CancellationToken cancellationToken = default)
        {
            return await _dbContext.Groups
                .AsNoTracking()
                .Include(x => x.Members)
                .Where(x => x.Members.Any(m => m.UserId == userId))
                .OrderByDescending(x => x.CreatedAt)
                .ToListAsync(cancellationToken);
        }

        public async Task AddAsync(Group group, CancellationToken cancellationToken = default)
        {
            await _dbContext.Groups.AddAsync(group, cancellationToken);
        }

        public void Remove(Group group) => _dbContext.Groups.Remove(group);
    }
}
