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

        public async Task<IReadOnlyList<PersonalExpense>> GetByUserIdAsync(Guid userId, CancellationToken cancellationToken = default) =>
            await _dbContext.PersonalExpenses
                .AsNoTracking()
                .Where(x => x.UserId == userId)
                .OrderByDescending(x => x.Date)
                .ThenByDescending(x => x.CreatedAt)
                .ToListAsync(cancellationToken);

        public Task<PersonalExpense?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
            _dbContext.PersonalExpenses.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        public async Task AddAsync(PersonalExpense expense, CancellationToken cancellationToken = default) =>
            await _dbContext.PersonalExpenses.AddAsync(expense, cancellationToken);

        public void Remove(PersonalExpense expense) =>
            _dbContext.PersonalExpenses.Remove(expense);
    }
}
