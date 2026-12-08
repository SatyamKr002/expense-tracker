using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Settlements.GetGroupSettlements
{
    public sealed record GetGroupSettlementsQuery(
        Guid GroupId);
}
