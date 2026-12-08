using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Authentication.Register
{
    public sealed record RegisterCommand(
        string Name,
        string Email,
        string Password);
}
