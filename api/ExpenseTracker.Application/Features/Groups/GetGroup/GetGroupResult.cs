namespace ExpenseTracker.Application.Features.Groups.GetGroup
{
    public sealed record GroupMemberResult(
        Guid UserId,
        string Name,
        string Email,
        DateTime JoinedAt);

    public sealed record GetGroupResult(
        Guid Id,
        string Name,
        Guid CreatedByUserId,
        DateTime CreatedAt,
        IReadOnlyCollection<GroupMemberResult> Members,
        int ExpenseCount,
        decimal TotalSpent);
}
