namespace ExpenseTracker.Domain.Exceptions
{
    public sealed class GroupValidationException : DomainException
    {
        public GroupValidationException(string message)
            : base(message)
        {
        }
    }
}
