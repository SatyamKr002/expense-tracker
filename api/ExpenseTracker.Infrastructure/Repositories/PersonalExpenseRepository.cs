using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Domain.Entities;
using ExpenseTracker.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.Infrastructure.Repositories
{
    internal sealed class PersonalExpenseRepository : IPersonalExpenseRepository
    {
        private readonly AppDbContext _dbContext;

        public PersonalExpenseRepository(AppDbContext dbContext)
        {
            _dbContext = dbContext;
        }

        public async Task<(IReadOnlyList<PersonalExpense> Items, int TotalCount)> GetPageAsync(
            Guid userId,
            PersonalExpenseFilter filter,
            int skip,
            int take,
            CancellationToken cancellationToken = default)
        {
            var query = _dbContext.PersonalExpenses.Where(x => x.UserId == userId);

            if (filter.Category is not null)
                query = query.Where(x => x.Category == filter.Category);

            if (filter.From is { } from)
                query = query.Where(x => x.Date >= from);

            if (filter.Until is { } until)
                query = query.Where(x => x.Date < until);

            if (!string.IsNullOrWhiteSpace(filter.Search))
            {
                var pattern = "%" + EscapeLike(filter.Search.Trim()) + "%";
                query = query.Where(x =>
                    EF.Functions.Like(x.Description, pattern, @"\") ||
                    (x.Notes != null && EF.Functions.Like(x.Notes, pattern, @"\")));
            }

            var total = await query.CountAsync(cancellationToken);

            var items = await query
                .AsNoTracking()
                .OrderByDescending(x => x.Date)
                .ThenByDescending(x => x.CreatedAt)
                .ThenByDescending(x => x.Id)
                .Skip(skip)
                .Take(take)
                .ToListAsync(cancellationToken);

            return (items, total);
        }

        public async Task<IReadOnlyList<PersonalExpenseMonthTotal>> GetMonthTotalsAsync(
            Guid userId,
            DateOnly from,
            DateOnly until,
            CancellationToken cancellationToken = default) =>
            await _dbContext.PersonalExpenses
                .Where(x => x.UserId == userId && x.Date >= from && x.Date < until)
                .GroupBy(x => new { x.Date.Year, x.Date.Month, x.Category })
                .Select(g => new PersonalExpenseMonthTotal(
                    g.Key.Year,
                    g.Key.Month,
                    g.Key.Category,
                    g.Sum(x => x.Amount),
                    g.Count()))
                .ToListAsync(cancellationToken);

        public async Task<(int Count, decimal Total)> GetAllTimeTotalsAsync(
            Guid userId,
            CancellationToken cancellationToken = default)
        {
            var totals = await _dbContext.PersonalExpenses
                .Where(x => x.UserId == userId)
                .GroupBy(_ => 1)
                .Select(g => new { Count = g.Count(), Total = g.Sum(x => x.Amount) })
                .FirstOrDefaultAsync(cancellationToken);

            return totals is null ? (0, 0m) : (totals.Count, totals.Total);
        }

        public Task<PersonalExpense?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
            _dbContext.PersonalExpenses.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        public async Task AddAsync(PersonalExpense expense, CancellationToken cancellationToken = default) =>
            await _dbContext.PersonalExpenses.AddAsync(expense, cancellationToken);

        public void Remove(PersonalExpense expense) =>
            _dbContext.PersonalExpenses.Remove(expense);

        private static string EscapeLike(string value) =>
            value.Replace(@"\", @"\\").Replace("%", @"\%").Replace("_", @"\_").Replace("[", @"\[");
    }
}
