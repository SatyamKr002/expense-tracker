using ExpenseTracker.Application.Abstractions.Authentication;
using System.Security.Claims;

namespace ExpenseTracker.Api.Authentication
{
    public sealed class CurrentUser : ICurrentUser
    {
        private readonly IHttpContextAccessor _httpContextAccessor;

        public CurrentUser(IHttpContextAccessor httpContextAccessor)
        {
            _httpContextAccessor = httpContextAccessor;
        }

        public Guid UserId
        {
            get
            {
                var value =
                    _httpContextAccessor
                        .HttpContext?
                        .User
                        .FindFirstValue(
                            ClaimTypes.NameIdentifier);

                if (!Guid.TryParse(value, out var userId))
                {
                    throw new UnauthorizedAccessException(
                        "Authenticated user identifier is missing.");
                }

                return userId;
            }
        }
    }
}
