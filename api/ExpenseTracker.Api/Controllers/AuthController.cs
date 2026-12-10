using ExpenseTracker.Api.Authentication;
using ExpenseTracker.Api.Contracts.Authentication;
using ExpenseTracker.Application.Features.Authentication.Common;
using ExpenseTracker.Application.Features.Authentication.Login;
using ExpenseTracker.Application.Features.Authentication.Logout;
using ExpenseTracker.Application.Features.Authentication.Refresh;
using ExpenseTracker.Application.Features.Authentication.Register;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;

namespace ExpenseTracker.Api.Controllers
{
    /// <summary>
    /// Login and register return a short-lived access token in the body and
    /// set the refresh token as an HttpOnly cookie that JavaScript cannot
    /// read. POST /refresh swaps the cookie for a new pair; POST /logout
    /// revokes it.
    /// </summary>
    [ApiController]
    [Route("api/auth")]
    public sealed class AuthController : ControllerBase
    {
        // Refresh and logout run on the cookie alone, so they demand a custom
        // header as well. Browsers only send custom headers cross-origin after
        // a CORS preflight, which fails for origins not in Cors:AllowedOrigins.
        // That stops other sites from triggering these requests (CSRF).
        private const string CsrfHeader = "X-Requested-With";

        /// <summary>Per-IP limit on login and register (see Program.cs).</summary>
        public const string RateLimitPolicy = "auth";

        private readonly RegisterHandler _registerHandler;
        private readonly LoginHandler _loginHandler;
        private readonly RefreshTokenHandler _refreshTokenHandler;
        private readonly LogoutHandler _logoutHandler;
        private readonly RefreshCookieOptions _cookieOptions;

        public AuthController(
            RegisterHandler registerHandler,
            LoginHandler loginHandler,
            RefreshTokenHandler refreshTokenHandler,
            LogoutHandler logoutHandler,
            IOptions<RefreshCookieOptions> cookieOptions)
        {
            _registerHandler = registerHandler;
            _loginHandler = loginHandler;
            _refreshTokenHandler = refreshTokenHandler;
            _logoutHandler = logoutHandler;
            _cookieOptions = cookieOptions.Value;
        }

        [HttpPost("register")]
        [EnableRateLimiting(RateLimitPolicy)]
        public async Task<ActionResult<AuthResponse>> Register(
            RegisterRequest request,
            CancellationToken cancellationToken)
        {
            var result =
                await _registerHandler.HandleAsync(
                    new RegisterCommand(
                        request.Name,
                        request.Email,
                        request.Password),
                    cancellationToken);

            return Ok(StartSession(result));
        }

        [HttpPost("login")]
        [EnableRateLimiting(RateLimitPolicy)]
        public async Task<ActionResult<AuthResponse>> Login(
            LoginRequest request,
            CancellationToken cancellationToken)
        {
            var result =
                await _loginHandler.HandleAsync(
                    new LoginCommand(
                        request.Email,
                        request.Password),
                    cancellationToken);

            return Ok(StartSession(result));
        }

        [HttpPost("refresh")]
        public async Task<ActionResult<AuthResponse>> Refresh(
            CancellationToken cancellationToken)
        {
            if (!Request.Headers.ContainsKey(CsrfHeader))
                return Problem(
                    statusCode: StatusCodes.Status400BadRequest,
                    title: "Invalid request",
                    detail: $"The {CsrfHeader} header is required.");

            try
            {
                var result = await _refreshTokenHandler.HandleAsync(
                    Request.Cookies[RefreshCookieOptions.CookieName],
                    cancellationToken);

                return Ok(StartSession(result));
            }
            catch (UnauthorizedAccessException ex)
            {
                // Answer here rather than rethrowing: the exception handler
                // clears response headers, which would lose the Set-Cookie
                // that drops the dead cookie.
                DeleteRefreshCookie();

                return Problem(
                    statusCode: StatusCodes.Status401Unauthorized,
                    title: "Unauthorized",
                    detail: ex.Message);
            }
        }

        [HttpPost("logout")]
        public async Task<IActionResult> Logout(
            CancellationToken cancellationToken)
        {
            if (!Request.Headers.ContainsKey(CsrfHeader))
                return Problem(
                    statusCode: StatusCodes.Status400BadRequest,
                    title: "Invalid request",
                    detail: $"The {CsrfHeader} header is required.");

            await _logoutHandler.HandleAsync(
                Request.Cookies[RefreshCookieOptions.CookieName],
                cancellationToken);

            DeleteRefreshCookie();

            return NoContent();
        }

        private AuthResponse StartSession(AuthResult result)
        {
            Response.Cookies.Append(
                RefreshCookieOptions.CookieName,
                result.RefreshToken,
                CreateCookieOptions(result.RefreshTokenExpiresAt));

            return new AuthResponse(
                result.UserId,
                result.Name,
                result.Email,
                result.AccessToken);
        }

        private void DeleteRefreshCookie() =>
            Response.Cookies.Delete(
                RefreshCookieOptions.CookieName,
                CreateCookieOptions(expires: null));

        private CookieOptions CreateCookieOptions(DateTime? expires) => new()
        {
            HttpOnly = true,
            Secure = _cookieOptions.Secure || _cookieOptions.SameSite == SameSiteMode.None,
            SameSite = _cookieOptions.SameSite,
            Path = RefreshCookieOptions.CookiePath,
            Expires = expires is null ? null : new DateTimeOffset(expires.Value, TimeSpan.Zero),
            IsEssential = true
        };
    }
}
