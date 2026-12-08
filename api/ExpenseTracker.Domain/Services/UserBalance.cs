using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Domain.Services
{
    public sealed record UserBalance(
         Guid UserId,
         decimal Balance);
}
