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

        public async Task<(IReadOnlyList<Expense> Items, int TotalCount)> GetPageByGroupIdAsync(
            Guid groupId, int skip, int take, CancellationToken cancellationToken = default)
        {
            var query = _dbContext.Expenses.Where(x => x.GroupId == groupId);

            var total = await query.CountAsync(cancellationToken);

            var items = await query
                .AsNoTracking()
                .Include(x => x.Splits)
                .OrderByDescending(x => x.CreatedAt)
                .ThenByDescending(x => x.Id)
                .Skip(skip)
                .Take(take)
                .AsSplitQuery()
                .ToListAsync(cancellationToken);

            return (items, total);
        }

        public async Task<(int Count, decimal Total)> GetTotalsByGroupIdAsync(
            Guid groupId, CancellationToken cancellationToken = default)
        {
            var totals = await _dbContext.Expenses
                .Where(x => x.GroupId == groupId)
                .GroupBy(_ => 1)
                .Select(g => new { Count = g.Count(), Total = g.Sum(x => x.Amount) })
                .FirstOrDefaultAsync(cancellationToken);

            return totals is null ? (0, 0m) : (totals.Count, totals.Total);
        }

        public async Task AddAsync(Expense expense, CancellationToken cancellationToken = default)
        {
            await _dbContext.Expenses.AddAsync(expense, cancellationToken);
        }

        public void Remove(Expense expense)
        {
            _dbContext.Expenses.Remove(expense);
        }
    }
}
