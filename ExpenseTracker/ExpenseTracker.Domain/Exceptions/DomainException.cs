using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Domain.Exceptions
{
    public abstract class DomainException : Exception
    {
        protected DomainException(string message)
            : base(message)
        {
        }
    }
}
