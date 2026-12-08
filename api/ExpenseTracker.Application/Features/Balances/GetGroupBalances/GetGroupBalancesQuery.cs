using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Balances.GetGroupBalances
{
    public sealed record GetGroupBalancesQuery(
    Guid GroupId);
}
