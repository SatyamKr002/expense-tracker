using ExpenseTracker.Api.Contracts.Expenses;
using ExpenseTracker.Application.Common.Paging;
using ExpenseTracker.Application.Features.Balances.GetGroupBalances;
using ExpenseTracker.Application.Features.Expenses.CreateExpense;
using ExpenseTracker.Application.Features.Expenses.DeleteExpense;
using ExpenseTracker.Application.Features.Expenses.GetExpense;
using ExpenseTracker.Application.Features.Expenses.GetGroupExpenses;
using ExpenseTracker.Application.Features.Expenses.UpdateExpense;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ExpenseTracker.Api.Controllers
{
    [ApiController]
    [Authorize]
    [Route("api")]
    public class ExpensesController : ControllerBase
    {
        private readonly CreateExpenseHandler _createExpenseHandler;
        private readonly GetExpenseHandler _getExpenseHandler;
        private readonly GetGroupExpensesHandler _getGroupExpensesHandler;
        private readonly GetGroupBalancesHandler _getGroupBalancesHandler;
        private readonly DeleteExpenseHandler _deleteExpenseHandler;
        private readonly UpdateExpenseHandler _updateExpenseHandler;

        public ExpensesController(CreateExpenseHandler createExpenseHandler,
            GetExpenseHandler getExpenseHandler, GetGroupExpensesHandler getGroupExpensesHandler,
            GetGroupBalancesHandler getGroupBalancesHandler,
            DeleteExpenseHandler deleteExpenseHandler,
            UpdateExpenseHandler updateExpenseHandler)
        {
            _updateExpenseHandler = updateExpenseHandler;
            _deleteExpenseHandler = deleteExpenseHandler;
            _createExpenseHandler = createExpenseHandler;
            _getExpenseHandler = getExpenseHandler;
            _getGroupExpensesHandler = getGroupExpensesHandler;
            _getGroupBalancesHandler = getGroupBalancesHandler;
        }

        [HttpPost("groups/{groupId:guid}/expenses")]
        public async Task<ActionResult<CreateExpenseResult>> Create(
          Guid groupId,
          CreateExpenseRequest request,
          CancellationToken cancellationToken)
        {
            var command = new CreateExpenseCommand(
                groupId,
                request.PaidByUserId,
                request.Description,
                request.Amount,
                request.SplitType,
                request.Participants
                    .Select(x => new ExpenseParticipant(
                        x.UserId,
                        x.Value))
                    .ToList());

            var result = await _createExpenseHandler.HandleAsync(
                command,
                cancellationToken);

            return Created(
                $"/api/expenses/{result.Id}",
                result);
        }


        [HttpGet("expenses/{expenseId:guid}")]
        public async Task<ActionResult<GetExpenseResult>> GetById(
            Guid expenseId,
            CancellationToken cancellationToken)
        {
            var result = await _getExpenseHandler.HandleAsync(
                new GetExpenseQuery(expenseId),
                cancellationToken);

            return Ok(result);
        }


        [HttpPut("expenses/{expenseId:guid}")]
        public async Task<ActionResult<CreateExpenseResult>> Update(
            Guid expenseId,
            CreateExpenseRequest request,
            CancellationToken cancellationToken)
        {
            var result = await _updateExpenseHandler.HandleAsync(
                new UpdateExpenseCommand(
                    expenseId,
                    request.PaidByUserId,
                    request.Description,
                    request.Amount,
                    request.SplitType,
                    request.Participants
                        .Select(x => new ExpenseParticipant(x.UserId, x.Value))
                        .ToList()),
                cancellationToken);

            return Ok(result);
        }


        [HttpDelete("expenses/{expenseId:guid}")]
        public async Task<IActionResult> Delete(
            Guid expenseId,
            CancellationToken cancellationToken)
        {
            await _deleteExpenseHandler.HandleAsync(
                new DeleteExpenseCommand(expenseId),
                cancellationToken);

            return NoContent();
        }


        [HttpGet("groups/{groupId:guid}/expenses")]
        public async Task<ActionResult<PagedResult<GetExpenseResult>>> GetByGroup(
            Guid groupId,
            [FromQuery] int? page,
            [FromQuery] int? pageSize,
            CancellationToken cancellationToken)
        {
            var result = await _getGroupExpensesHandler.HandleAsync(
                new GetGroupExpensesQuery(groupId, new PageRequest(page, pageSize)),
                cancellationToken);

            return Ok(result);
        }


        [HttpGet("groups/{groupId:guid}/balances")]
        public async Task<ActionResult<GetGroupBalancesResult>>GetBalances(
            Guid groupId,
            CancellationToken cancellationToken)
        {
            var result =
                await _getGroupBalancesHandler.HandleAsync(
                    new GetGroupBalancesQuery(groupId),
                    cancellationToken);

            return Ok(result);
        }

    }
}
