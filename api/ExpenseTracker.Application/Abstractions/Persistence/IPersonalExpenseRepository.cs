using ExpenseTracker.Domain.Entities;

namespace ExpenseTracker.Application.Abstractions.Persistence
{
    public sealed record PersonalExpenseFilter(
        string? Category = null,
        DateOnly? From = null,
        DateOnly? Until = null,
        string? Search = null);

    public sealed record PersonalExpenseMonthTotal(
        int Year,
        int Month,
        string Category,
        decimal Total,
        int Count);

    public interface IPersonalExpenseRepository
    {
        Task<(IReadOnlyList<PersonalExpense> Items, int TotalCount)> GetPageAsync(
            Guid userId,
            PersonalExpenseFilter filter,
            int skip,
            int take,
            CancellationToken cancellationToken = default);

        Task<IReadOnlyList<PersonalExpenseMonthTotal>> GetMonthTotalsAsync(
            Guid userId,
            DateOnly from,
            DateOnly until,
            CancellationToken cancellationToken = default);

        Task<(int Count, decimal Total)> GetAllTimeTotalsAsync(Guid userId, CancellationToken cancellationToken = default);

        Task<PersonalExpense?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

        Task AddAsync(PersonalExpense expense, CancellationToken cancellationToken = default);

        void Remove(PersonalExpense expense);
    }
}
