using ExpenseTracker.Api.Contracts.Settlements;
using ExpenseTracker.Application.Features.Settlements.CreateSettlement;
using ExpenseTracker.Application.Features.Settlements.GetGroupSettlements;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ExpenseTracker.Api.Controllers
{
    [ApiController]
    [Authorize]
    [Route("api")]
    public class SettlementsController : ControllerBase
    {
        private readonly CreateSettlementHandler _createSettlementHandler;
        private readonly GetGroupSettlementsHandler _getGroupSettlementsHandler;

        public SettlementsController(
            CreateSettlementHandler createSettlementHandler, 
            GetGroupSettlementsHandler getGroupSettlementsHandler)
        {
            _createSettlementHandler = createSettlementHandler;
            _getGroupSettlementsHandler = getGroupSettlementsHandler;
        }

        [HttpPost("groups/{groupId:guid}/settlements")]
        public async Task<ActionResult<CreateSettlementResult>> Create(
            Guid groupId,
            CreateSettlementRequest request,
            CancellationToken cancellationToken)
        {
            var command = new CreateSettlementCommand(
                groupId,
                request.PaidByUserId,
                request.PaidToUserId,
                request.Amount);

            var result =
                await _createSettlementHandler.HandleAsync(
                    command,
                    cancellationToken);

            return Created(
                $"/api/groups/{groupId}/settlements/{result.Id}",
                result);
        }

        [HttpGet("groups/{groupId:guid}/settlements")]
        public async Task<ActionResult<IReadOnlyList<SettlementResult>>> GetByGroup(
            Guid groupId,
            CancellationToken cancellationToken)
        {
            var result =
                await _getGroupSettlementsHandler.HandleAsync(
                    new GetGroupSettlementsQuery(groupId),
                    cancellationToken);

            return Ok(result);
        }

    }
}
