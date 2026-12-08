using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Domain.Exceptions
{
    public sealed class InvalidSettlementException
    : DomainException
    {
        public InvalidSettlementException(string message)
            : base(message)
        {
        }
    }
}
