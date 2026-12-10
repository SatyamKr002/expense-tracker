namespace ExpenseTracker.Application.Common.Paging
{
    public sealed record PagedResult<T>(
        IReadOnlyList<T> Items,
        int Page,
        int PageSize,
        int TotalCount)
    {
        public bool HasMore => Page * PageSize < TotalCount;
    }

    public readonly record struct PageRequest
    {
        public const int DefaultPageSize = 20;
        public const int MaxPageSize = 100;

        public int Page { get; }
        public int PageSize { get; }
        public int Skip => (Page - 1) * PageSize;

        public PageRequest(int? page, int? pageSize)
        {
            Page = Math.Max(page ?? 1, 1);
            PageSize = Math.Clamp(pageSize ?? DefaultPageSize, 1, MaxPageSize);
        }
    }
}
