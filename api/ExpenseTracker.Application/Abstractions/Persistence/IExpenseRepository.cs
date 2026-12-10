using ExpenseTracker.Domain.Entities;

namespace ExpenseTracker.Application.Abstractions.Persistence
{
    public interface IExpenseRepository
    {
        Task<Expense?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

        Task<Expense?> GetForUpdateAsync(Guid id, CancellationToken cancellationToken = default);

        Task<IReadOnlyList<Expense>> GetByGroupIdAsync(Guid groupId, CancellationToken cancellationToken = default);

        Task<(IReadOnlyList<Expense> Items, int TotalCount)> GetPageByGroupIdAsync(
            Guid groupId, int skip, int take, CancellationToken cancellationToken = default);

        Task<(int Count, decimal Total)> GetTotalsByGroupIdAsync(Guid groupId, CancellationToken cancellationToken = default);

        Task AddAsync(Expense expense, CancellationToken cancellationToken = default);

        void Update(Expense expense);

        void Remove(Expense expense);
    }
}
