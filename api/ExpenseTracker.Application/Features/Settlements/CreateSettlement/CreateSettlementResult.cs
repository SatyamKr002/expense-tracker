using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Settlements.CreateSettlement
{
    public sealed record CreateSettlementResult(
        Guid Id,
        Guid GroupId,
        Guid PaidByUserId,
        Guid PaidToUserId,
        decimal Amount,
        DateTime CreatedAt);
}
