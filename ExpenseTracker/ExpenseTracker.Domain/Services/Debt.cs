using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Domain.Services
{
    public sealed record Debt(
         Guid FromUserId,
         Guid ToUserId,
         decimal Amount);
}
