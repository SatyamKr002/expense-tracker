using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Domain.Exceptions
{
    public sealed class DuplicateMemberException
    : DomainException
    {
        public DuplicateMemberException(Guid userId)
            : base(
                $"User '{userId}' is already a member of the group.")
        {
        }
    }
}
