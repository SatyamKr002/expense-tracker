using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Settlements.GetGroupSettlements
{
    public sealed record SettlementResult(
        Guid Id,
        Guid GroupId,
        Guid PaidByUserId,
        Guid PaidToUserId,
        decimal Amount,
        DateTime CreatedAt);
}
