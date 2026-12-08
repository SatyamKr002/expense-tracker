using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Settlements.CreateSettlement
{
    public sealed record CreateSettlementCommand(
        Guid GroupId,
        Guid PaidByUserId,
        Guid PaidToUserId,
        decimal Amount);
}
