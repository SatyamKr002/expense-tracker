namespace ExpenseTracker.Api.Contracts.Groups
{
    public sealed class AddGroupMemberRequest
    {
        public Guid UserId { get; init; }
    }
}
