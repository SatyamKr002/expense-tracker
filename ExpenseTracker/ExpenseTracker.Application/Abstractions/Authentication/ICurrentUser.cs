using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Abstractions.Authentication
{
    public interface ICurrentUser
    {
        Guid UserId { get; }
    }
}
