using ExpenseTracker.Api.Contracts.Authentication;
using ExpenseTracker.Application.Features.Authentication.Login;
using ExpenseTracker.Application.Features.Authentication.Register;
using Microsoft.AspNetCore.Mvc;

namespace ExpenseTracker.Api.Controllers
{
    [ApiController]
    [Route("api/auth")]
    public sealed class AuthController : ControllerBase
    {
        private readonly RegisterHandler _registerHandler;
        private readonly LoginHandler _loginHandler;

        public AuthController(
            RegisterHandler registerHandler,
            LoginHandler loginHandler)
        {
            _registerHandler = registerHandler;
            _loginHandler = loginHandler;
        }

        [HttpPost("register")]
        public async Task<ActionResult<RegisterResult>> Register(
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

            return Ok(result);
        }

        [HttpPost("login")]
        public async Task<ActionResult<LoginResult>> Login(
            LoginRequest request,
            CancellationToken cancellationToken)
        {
            var result =
                await _loginHandler.HandleAsync(
                    new LoginCommand(
                        request.Email,
                        request.Password),
                    cancellationToken);

            return Ok(result);
        }
    }
}
