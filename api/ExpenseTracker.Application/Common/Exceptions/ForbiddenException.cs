using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Common.Exceptions
{
    public sealed class ForbiddenException : Exception
    {
        public ForbiddenException(string message)
            : base(message)
        {
        }
    }
}
