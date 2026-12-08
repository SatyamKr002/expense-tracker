using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Domain.Exceptions
{
    public sealed class InvalidSplitException
    : DomainException
    {
        public InvalidSplitException(string message)
            : base(message)
        {
        }
    }
}
