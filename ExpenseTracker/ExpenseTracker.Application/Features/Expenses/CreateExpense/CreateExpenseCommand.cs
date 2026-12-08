using ExpenseTracker.Domain.Enums;
using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Expenses.CreateExpense
{
    public sealed record ExpenseParticipant(
         Guid UserId,
         decimal? Value = null);

    public sealed record CreateExpenseCommand(
        Guid GroupId,
        Guid PaidByUserId,
        string Description,
        decimal Amount,
        SplitType SplitType,
        IReadOnlyCollection<ExpenseParticipant> Participants);
}
