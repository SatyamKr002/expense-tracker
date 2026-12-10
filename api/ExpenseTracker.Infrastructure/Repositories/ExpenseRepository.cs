using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Domain.Entities;
using ExpenseTracker.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.Infrastructure.Repositories
{
    internal sealed class ExpenseRepository : IExpenseRepository
    {
        private readonly AppDbContext _dbContext;

        public ExpenseRepository(AppDbContext dbContext)
        {
            _dbContext = dbContext;
        }

        public async Task<Expense?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
        {
            return await _dbContext.Expenses
                .AsNoTracking()
                .Include(x => x.Splits)
                .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        }

        public Task<Expense?> GetForUpdateAsync(Guid id, CancellationToken cancellationToken = default) =>
            _dbContext.Expenses
                .Include(x => x.Splits)
                .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        public void Update(Expense expense)
        {
            var tracker = _dbContext.ChangeTracker;
            var autoDetect = tracker.AutoDetectChangesEnabled;
            tracker.AutoDetectChangesEnabled = false;

            try
            {
                foreach (var split in expense.Splits)
                {
                    if (_dbContext.Entry(split).State == EntityState.Detached)
                        _dbContext.Add(split);
                }
            }
            finally
            {
                tracker.AutoDetectChangesEnabled = autoDetect;
            }
        }

        public async Task<IReadOnlyList<Expense>> GetByGroupIdAsync(Guid groupId, CancellationToken cancellationToken = default)
        {
            return await _dbContext.Expenses
                .AsNoTracking()
                .Include(x => x.Splits)
                .Where(x => x.GroupId == groupId)
                .OrderByDescending(x => x.CreatedAt)
                .ToListAsync(cancellationToken);
        }

        public async Task AddAsync(Expense expense, CancellationToken cancellationToken = default)
        {
            await _dbContext.Expenses.AddAsync(expense, cancellationToken);
        }

        public void Remove(Expense expense)
        {
            // Splits are removed by the ON DELETE CASCADE foreign key.
            _dbContext.Expenses.Remove(expense);
        }
    }
}
