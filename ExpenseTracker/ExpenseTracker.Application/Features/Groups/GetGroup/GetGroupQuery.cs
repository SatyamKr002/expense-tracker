using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Groups.GetGroup
{
    public sealed record GetGroupQuery(Guid GroupId);
}
