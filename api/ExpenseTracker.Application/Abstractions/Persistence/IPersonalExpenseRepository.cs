using ExpenseTracker.Domain.Entities;

namespace ExpenseTracker.Application.Abstractions.Persistence
{
    public interface IPersonalExpenseRepository
    {
        /// <summary>The user's expenses, newest date first.</summary>
        Task<IReadOnlyList<PersonalExpense>> GetByUserIdAsync(Guid userId, CancellationToken cancellationToken = default);

        Task<PersonalExpense?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

        Task AddAsync(PersonalExpense expense, CancellationToken cancellationToken = default);

        void Remove(PersonalExpense expense);
    }
}
