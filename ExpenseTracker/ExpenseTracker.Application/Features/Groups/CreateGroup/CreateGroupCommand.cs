using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Groups.CreateGroup
{
    public sealed record CreateGroupCommand(
      string Name);
}
