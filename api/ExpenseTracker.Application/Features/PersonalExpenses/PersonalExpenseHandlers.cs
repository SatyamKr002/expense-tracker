using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Domain.Entities;

namespace ExpenseTracker.Application.Features.PersonalExpenses
{
    /// <param name="Date">The day it was spent; today (UTC) when missing.</param>
    public sealed record CreatePersonalExpenseCommand(
        string Description,
        decimal Amount,
        string Category,
        string? Notes,
        DateOnly? Date);

    /// <summary>Adds a personal expense for the signed-in user.</summary>
    public sealed class CreatePersonalExpenseHandler
    {
        private readonly IPersonalExpenseRepository _repository;
        private readonly ICurrentUser _currentUser;
        private readonly IUnitOfWork _unitOfWork;

        public CreatePersonalExpenseHandler(
            IPersonalExpenseRepository repository,
            ICurrentUser currentUser,
            IUnitOfWork unitOfWork)
        {
            _repository = repository;
            _currentUser = currentUser;
            _unitOfWork = unitOfWork;
        }

        public async Task<PersonalExpenseResult> HandleAsync(
            CreatePersonalExpenseCommand command,
            CancellationToken cancellationToken = default)
        {
            var todayUtc = DateOnly.FromDateTime(DateTime.UtcNow);

            var expense = new PersonalExpense(
                _currentUser.UserId,
                command.Description,
                command.Amount,
                command.Category,
                command.Notes,
                command.Date ?? todayUtc,
                latestAllowedDate: todayUtc.AddDays(1));

            await _repository.AddAsync(expense, cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);

            return PersonalExpenseResult.From(expense);
        }
    }

    /// <summary>The signed-in user's personal expenses, newest first.</summary>
    public sealed class GetMyPersonalExpensesHandler
    {
        private readonly IPersonalExpenseRepository _repository;
        private readonly ICurrentUser _currentUser;

        public GetMyPersonalExpensesHandler(IPersonalExpenseRepository repository, ICurrentUser currentUser)
        {
            _repository = repository;
            _currentUser = currentUser;
        }

        public async Task<IReadOnlyList<PersonalExpenseResult>> HandleAsync(CancellationToken cancellationToken = default)
        {
            var expenses = await _repository.GetByUserIdAsync(_currentUser.UserId, cancellationToken);
            return expenses.Select(PersonalExpenseResult.From).ToList();
        }
    }

    public sealed record UpdatePersonalExpenseCommand(
        Guid Id,
        string Description,
        decimal Amount,
        string Category,
        string? Notes,
        DateOnly Date);

    public sealed class UpdatePersonalExpenseHandler
    {
        private readonly IPersonalExpenseRepository _repository;
        private readonly ICurrentUser _currentUser;
        private readonly IUnitOfWork _unitOfWork;

        public UpdatePersonalExpenseHandler(
            IPersonalExpenseRepository repository,
            ICurrentUser currentUser,
            IUnitOfWork unitOfWork)
        {
            _repository = repository;
            _currentUser = currentUser;
            _unitOfWork = unitOfWork;
        }

        public async Task<PersonalExpenseResult> HandleAsync(
            UpdatePersonalExpenseCommand command,
            CancellationToken cancellationToken = default)
        {
            var expense = await _repository.GetByIdAsync(command.Id, cancellationToken);

            if (expense is null || expense.UserId != _currentUser.UserId)
                throw new NotFoundException("Personal expense", command.Id);

            var todayUtc = DateOnly.FromDateTime(DateTime.UtcNow);

            expense.Update(
                command.Description,
                command.Amount,
                command.Category,
                command.Notes,
                command.Date,
                latestAllowedDate: todayUtc.AddDays(1));

            await _unitOfWork.SaveChangesAsync(cancellationToken);

            return PersonalExpenseResult.From(expense);
        }
    }

    public sealed record DeletePersonalExpenseCommand(Guid Id);

    /// <summary>
    /// Deletes one of the user's own expenses. Someone else's expense answers
    /// 404, not 403, so ids of other people's data can't be probed.
    /// </summary>
    public sealed class DeletePersonalExpenseHandler
    {
        private readonly IPersonalExpenseRepository _repository;
        private readonly ICurrentUser _currentUser;
        private readonly IUnitOfWork _unitOfWork;

        public DeletePersonalExpenseHandler(
            IPersonalExpenseRepository repository,
            ICurrentUser currentUser,
            IUnitOfWork unitOfWork)
        {
            _repository = repository;
            _currentUser = currentUser;
            _unitOfWork = unitOfWork;
        }

        public async Task HandleAsync(DeletePersonalExpenseCommand command, CancellationToken cancellationToken = default)
        {
            var expense = await _repository.GetByIdAsync(command.Id, cancellationToken);

            if (expense is null || expense.UserId != _currentUser.UserId)
                throw new NotFoundException("Personal expense", command.Id);

            _repository.Remove(expense);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }
    }
}
