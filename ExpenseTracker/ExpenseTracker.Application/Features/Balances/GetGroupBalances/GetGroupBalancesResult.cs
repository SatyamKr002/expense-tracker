using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Balances.GetGroupBalances
{
    public sealed record UserBalanceResult(
    Guid UserId,
    decimal Balance);

    public sealed record DebtResult(
        Guid FromUserId,
        Guid ToUserId,
        decimal Amount);

    public sealed record GetGroupBalancesResult(
        Guid GroupId,
        IReadOnlyCollection<UserBalanceResult> Balances,
        IReadOnlyCollection<DebtResult> Debts);
}
