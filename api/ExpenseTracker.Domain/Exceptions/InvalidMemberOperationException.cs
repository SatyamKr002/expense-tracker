namespace ExpenseTracker.Domain.Exceptions
{
    public sealed class InvalidMemberOperationException : DomainException
    {
        public InvalidMemberOperationException(string message)
            : base(message)
        {
        }
    }
}
