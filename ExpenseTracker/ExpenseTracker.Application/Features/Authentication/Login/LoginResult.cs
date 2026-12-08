using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Authentication.Login
{
    public sealed record LoginResult(
         Guid UserId,
         string Name,
         string Email,
         string AccessToken);
}
