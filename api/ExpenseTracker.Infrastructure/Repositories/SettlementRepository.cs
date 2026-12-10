using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Domain.Entities;
using ExpenseTracker.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Infrastructure.Repositories
{
    internal sealed class SettlementRepository : ISettlementRepository
    {
        private readonly AppDbContext _dbContext;

        public SettlementRepository(AppDbContext dbContext)
        {
            _dbContext = dbContext;
        }

        public async Task<IReadOnlyList<Settlement>> GetByGroupIdAsync(
            Guid groupId,
            CancellationToken cancellationToken = default)
        {
            return await _dbContext.Settlements
                .AsNoTracking()
                .Where(x => x.GroupId == groupId)
                .OrderByDescending(x => x.CreatedAt)
                .ToListAsync(cancellationToken);
        }

        public Task<Settlement?> GetByIdAsync(
            Guid id,
            CancellationToken cancellationToken = default) =>
            _dbContext.Settlements.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        public void Remove(Settlement settlement) =>
            _dbContext.Settlements.Remove(settlement);

        public async Task AddAsync(
            Settlement settlement,
            CancellationToken cancellationToken = default)
        {
            await _dbContext.Settlements.AddAsync(
                settlement,
                cancellationToken);

        }
    }
}
