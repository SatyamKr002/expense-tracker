using System.Globalization;
using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Application.Common.Paging;
using ExpenseTracker.Domain.Common;

namespace ExpenseTracker.Application.Features.PersonalExpenses
{
    public sealed record GetMyPersonalExpensesQuery(
        PageRequest Page,
        string? Category = null,
        string? Month = null,
        string? Search = null);

    public sealed class GetMyPersonalExpensesHandler
    {
        private readonly IPersonalExpenseRepository _repository;
        private readonly ICurrentUser _currentUser;

        public GetMyPersonalExpensesHandler(IPersonalExpenseRepository repository, ICurrentUser currentUser)
        {
            _repository = repository;
            _currentUser = currentUser;
        }

        public async Task<PagedResult<PersonalExpenseResult>> HandleAsync(
            GetMyPersonalExpensesQuery query,
            CancellationToken cancellationToken = default)
        {
            string? category = null;
            if (!string.IsNullOrWhiteSpace(query.Category))
            {
                category = ExpenseCategories.Normalize(query.Category)
                    ?? throw Months.Invalid("category", $"Category must be one of: {string.Join(", ", ExpenseCategories.All)}.");
            }

            DateOnly? from = null, until = null;
            if (!string.IsNullOrWhiteSpace(query.Month))
            {
                from = Months.Parse(query.Month);
                until = from.Value.AddMonths(1);
            }

            var search = string.IsNullOrWhiteSpace(query.Search) ? null : query.Search.Trim();
            if (search?.Length > 100)
                throw Months.Invalid("search", "Search can be at most 100 characters.");

            var (items, total) = await _repository.GetPageAsync(
                _currentUser.UserId,
                new PersonalExpenseFilter(category, from, until, search),
                query.Page.Skip,
                query.Page.PageSize,
                cancellationToken);

            return new PagedResult<PersonalExpenseResult>(
                items.Select(PersonalExpenseResult.From).ToList(),
                query.Page.Page,
                query.Page.PageSize,
                total);
        }
    }

    public sealed record CategoryTotalResult(string Category, decimal Total, int Count);

    public sealed record MonthTotalResult(string Month, decimal Total);

    public sealed record PersonalSummaryResult(
        string Month,
        decimal Total,
        int Count,
        decimal PreviousMonthTotal,
        IReadOnlyList<CategoryTotalResult> ByCategory,
        IReadOnlyList<MonthTotalResult> Monthly,
        decimal AllTimeTotal,
        int AllTimeCount);

    public sealed record GetPersonalSummaryQuery(string? Month, int? Months);

    public sealed class GetPersonalSummaryHandler
    {
        public const int DefaultMonths = 6;
        public const int MaxMonths = 12;

        private readonly IPersonalExpenseRepository _repository;
        private readonly ICurrentUser _currentUser;

        public GetPersonalSummaryHandler(IPersonalExpenseRepository repository, ICurrentUser currentUser)
        {
            _repository = repository;
            _currentUser = currentUser;
        }

        public async Task<PersonalSummaryResult> HandleAsync(
            GetPersonalSummaryQuery query,
            CancellationToken cancellationToken = default)
        {
            var month = string.IsNullOrWhiteSpace(query.Month)
                ? Months.Start(DateOnly.FromDateTime(DateTime.UtcNow))
                : Months.Parse(query.Month);

            var count = Math.Clamp(query.Months ?? DefaultMonths, 2, MaxMonths);
            var from = month.AddMonths(-(count - 1));
            var until = month.AddMonths(1);

            var totals = await _repository.GetMonthTotalsAsync(_currentUser.UserId, from, until, cancellationToken);
            var (allTimeCount, allTimeTotal) = await _repository.GetAllTimeTotalsAsync(_currentUser.UserId, cancellationToken);

            bool In(PersonalExpenseMonthTotal t, DateOnly m) => t.Year == m.Year && t.Month == m.Month;

            var thisMonth = totals.Where(t => In(t, month)).ToList();
            var previous = month.AddMonths(-1);

            var monthly = Enumerable.Range(0, count)
                .Select(i => from.AddMonths(i))
                .Select(m => new MonthTotalResult(Months.Format(m), totals.Where(t => In(t, m)).Sum(t => t.Total)))
                .ToList();

            return new PersonalSummaryResult(
                Months.Format(month),
                thisMonth.Sum(t => t.Total),
                thisMonth.Sum(t => t.Count),
                totals.Where(t => In(t, previous)).Sum(t => t.Total),
                thisMonth
                    .OrderByDescending(t => t.Total)
                    .ThenBy(t => t.Category)
                    .Select(t => new CategoryTotalResult(t.Category, t.Total, t.Count))
                    .ToList(),
                monthly,
                allTimeTotal,
                allTimeCount);
        }
    }

    internal static class Months
    {
        public static DateOnly Start(DateOnly day) => new(day.Year, day.Month, 1);

        public static string Format(DateOnly month) => month.ToString("yyyy-MM", CultureInfo.InvariantCulture);

        public static DateOnly Parse(string value)
        {
            if (!DateOnly.TryParseExact(value.Trim(), "yyyy-MM", CultureInfo.InvariantCulture, DateTimeStyles.None, out var month)
                || month < Domain.Entities.PersonalExpense.MinDate)
                throw Invalid("month", "Month must look like 2026-12 and be from the year 2000 on.");

            return month;
        }

        public static ValidationException Invalid(string field, string message) =>
            new(new Dictionary<string, string[]> { [field] = [message] });
    }
}
