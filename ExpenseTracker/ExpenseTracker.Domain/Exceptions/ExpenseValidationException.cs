using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Domain.Exceptions
{
    public sealed class ExpenseValidationException
    : DomainException
    {
        public ExpenseValidationException(string message)
            : base(message)
        {
        }
    }
}
