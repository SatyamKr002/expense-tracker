using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Groups.AddMember
{
    public sealed record AddMemberCommand(
     Guid GroupId,
     Guid UserId);
}
