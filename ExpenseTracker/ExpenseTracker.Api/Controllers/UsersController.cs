using ExpenseTracker.Application.Common.Users;
using ExpenseTracker.Application.Features.Users.GetCurrentUser;
using ExpenseTracker.Application.Features.Users.LookupUser;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ExpenseTracker.Api.Controllers
{
    [ApiController]
    [Authorize]
    [Route("api/users")]
    public sealed class UsersController : ControllerBase
    {
        private readonly GetCurrentUserHandler _getCurrentUserHandler;
        private readonly LookupUserHandler _lookupUserHandler;

        public UsersController(
            GetCurrentUserHandler getCurrentUserHandler,
            LookupUserHandler lookupUserHandler)
        {
            _getCurrentUserHandler = getCurrentUserHandler;
            _lookupUserHandler = lookupUserHandler;
        }

        /// <summary>The signed-in user's profile.</summary>
        [HttpGet("me")]
        public async Task<ActionResult<UserSummary>> Me(CancellationToken cancellationToken)
        {
            return Ok(await _getCurrentUserHandler.HandleAsync(cancellationToken));
        }

        /// <summary>Find a registered user by exact email (used to add group members).</summary>
        [HttpGet("lookup")]
        public async Task<ActionResult<UserSummary>> Lookup(
            [FromQuery] string email,
            CancellationToken cancellationToken)
        {
            return Ok(await _lookupUserHandler.HandleAsync(
                new LookupUserQuery(email),
                cancellationToken));
        }
    }
}
