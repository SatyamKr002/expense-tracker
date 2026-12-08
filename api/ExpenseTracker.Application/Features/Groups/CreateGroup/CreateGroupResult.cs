using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Groups.CreateGroup
{
    public sealed record CreateGroupResult(
    Guid Id,
    string Name,
    Guid CreatedByUserId,
    DateTime CreatedAt);
}
