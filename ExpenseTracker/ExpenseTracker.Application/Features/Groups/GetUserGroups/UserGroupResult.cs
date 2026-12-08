namespace ExpenseTracker.Application.Features.Groups.GetUserGroups
{
    public sealed record UserGroupResult(
        Guid Id,
        string Name,
        Guid CreatedByUserId,
        DateTime CreatedAt,
        int MemberCount);
}
