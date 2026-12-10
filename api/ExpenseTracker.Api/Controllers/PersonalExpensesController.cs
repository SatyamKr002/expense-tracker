using ExpenseTracker.Api.Contracts.PersonalExpenses;
using ExpenseTracker.Application.Common.Paging;
using ExpenseTracker.Application.Features.PersonalExpenses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ExpenseTracker.Api.Controllers
{
    /// <summary>The signed-in user's own (not shared) expenses.</summary>
    [ApiController]
    [Authorize]
    [Route("api/personal-expenses")]
    public sealed class PersonalExpensesController : ControllerBase
    {
        private readonly CreatePersonalExpenseHandler _createHandler;
        private readonly GetMyPersonalExpensesHandler _listHandler;
        private readonly UpdatePersonalExpenseHandler _updateHandler;
        private readonly DeletePersonalExpenseHandler _deleteHandler;
        private readonly GetPersonalSummaryHandler _summaryHandler;

        public PersonalExpensesController(
            CreatePersonalExpenseHandler createHandler,
            GetMyPersonalExpensesHandler listHandler,
            UpdatePersonalExpenseHandler updateHandler,
            DeletePersonalExpenseHandler deleteHandler,
            GetPersonalSummaryHandler summaryHandler)
        {
            _createHandler = createHandler;
            _listHandler = listHandler;
            _updateHandler = updateHandler;
            _deleteHandler = deleteHandler;
            _summaryHandler = summaryHandler;
        }

        [HttpGet]
        public async Task<ActionResult<PagedResult<PersonalExpenseResult>>> List(
            [FromQuery] int? page,
            [FromQuery] int? pageSize,
            [FromQuery] string? category,
            [FromQuery] string? month,
            [FromQuery] string? search,
            CancellationToken cancellationToken) =>
            Ok(await _listHandler.HandleAsync(
                new GetMyPersonalExpensesQuery(new PageRequest(page, pageSize), category, month, search),
                cancellationToken));

        [HttpGet("summary")]
        public async Task<ActionResult<PersonalSummaryResult>> Summary(
            [FromQuery] string? month,
            [FromQuery] int? months,
            CancellationToken cancellationToken) =>
            Ok(await _summaryHandler.HandleAsync(new GetPersonalSummaryQuery(month, months), cancellationToken));

        [HttpPost]
        public async Task<ActionResult<PersonalExpenseResult>> Create(
            CreatePersonalExpenseRequest request,
            CancellationToken cancellationToken)
        {
            var result = await _createHandler.HandleAsync(
                new CreatePersonalExpenseCommand(
                    request.Description,
                    request.Amount,
                    request.Category,
                    request.Notes,
                    request.Date),
                cancellationToken);

            return Created($"/api/personal-expenses/{result.Id}", result);
        }

        [HttpPut("{id:guid}")]
        public async Task<ActionResult<PersonalExpenseResult>> Update(
            Guid id,
            UpdatePersonalExpenseRequest request,
            CancellationToken cancellationToken) =>
            Ok(await _updateHandler.HandleAsync(
                new UpdatePersonalExpenseCommand(
                    id,
                    request.Description,
                    request.Amount,
                    request.Category,
                    request.Notes,
                    request.Date),
                cancellationToken));

        [HttpDelete("{id:guid}")]
        public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
        {
            await _deleteHandler.HandleAsync(new DeletePersonalExpenseCommand(id), cancellationToken);
            return NoContent();
        }
    }
}
