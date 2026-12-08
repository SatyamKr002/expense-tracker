using ExpenseTracker.Api.Contracts.Ai;
using ExpenseTracker.Application.Features.Ai.ParseExpense;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ExpenseTracker.Api.Controllers
{
    [ApiController]
    [Authorize]
    [Route("api/ai")]
    public sealed class AiController : ControllerBase
    {
        public const string RateLimitPolicy = "ai";

        private readonly ParseExpenseHandler _parseExpenseHandler;

        public AiController(ParseExpenseHandler parseExpenseHandler)
        {
            _parseExpenseHandler = parseExpenseHandler;
        }

        /// <summary>
        /// Turns a spoken or typed sentence into expense form fields.
        /// Nothing is saved; the client fills its form for the user to check.
        /// </summary>
        [HttpPost("parse-expense")]
        [EnableRateLimiting(RateLimitPolicy)]
        public async Task<ActionResult<ParseExpenseResult>> ParseExpense(
            ParseExpenseRequest request,
            CancellationToken cancellationToken)
        {
            return Ok(await _parseExpenseHandler.HandleAsync(
                new ParseExpenseCommand(request.Text, request.GroupId, request.Today),
                cancellationToken));
        }
    }
}
