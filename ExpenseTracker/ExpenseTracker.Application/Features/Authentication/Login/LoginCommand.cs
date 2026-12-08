using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Authentication.Login
{
    public sealed record LoginCommand(
         string Email,
         string Password);
}
