using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Domain.Entities;
using ExpenseTracker.Domain.Enums;
using ExpenseTracker.Domain.Services;

namespace ExpenseTracker.Application.Features.Expenses.CreateExpense
{
    public sealed class CreateExpenseHandler
    {
        private readonly IGroupRepository _groupRepository;
        private readonly IExpenseRepository _expenseRepository;
        private readonly ICurrentUser _currentUser;
        private readonly IUnitOfWork _unitOfWork;

        public CreateExpenseHandler(
            IGroupRepository groupRepository,
            IExpenseRepository expenseRepository,
            ICurrentUser currentUser,
            IUnitOfWork unitOfWork)
        {
            _groupRepository = groupRepository;
            _expenseRepository = expenseRepository;
            _currentUser = currentUser;
            _unitOfWork = unitOfWork;
        }

        public async Task<CreateExpenseResult> HandleAsync(
            CreateExpenseCommand command,
            CancellationToken cancellationToken = default)
        {
            var group =
                await _groupRepository.GetByIdWithMembersAsync(
                    command.GroupId,
                    cancellationToken)
                ?? throw new NotFoundException("Group", command.GroupId);

            if (!group.HasMember(_currentUser.UserId))
                throw new ForbiddenException("You are not a member of this group.");

            if (!group.HasMember(command.PaidByUserId))
                throw Invalid("paidByUserId", "Payer must be a member of the group.");

            if (command.Participants.Count == 0)
                throw Invalid("participants", "At least one participant is required.");

            if (command.Participants.GroupBy(x => x.UserId).Any(x => x.Count() > 1))
                throw Invalid("participants", "An expense cannot contain duplicate participants.");

            if (command.Participants.Any(x => !group.HasMember(x.UserId)))
                throw Invalid("participants", "Every participant must be a member of the group.");

            var participants = command.Participants
                .Select(x => (x.UserId, x.Value))
                .ToList();

            var shares = command.SplitType switch
            {
                SplitType.Equal => SplitCalculator.Equal(
                    command.Amount,
                    participants.Select(x => x.UserId).ToList()),

                SplitType.Exact => SplitCalculator.Exact(command.Amount, participants),

                SplitType.Percentage => SplitCalculator.Percentage(command.Amount, participants),

                SplitType.Shares => SplitCalculator.Shares(command.Amount, participants),

                _ => throw Invalid("splitType", "Unsupported split type.")
            };

            var expense = new Expense(
                command.GroupId,
                command.PaidByUserId,
                command.Description.Trim(),
                command.Amount,
                command.SplitType);

            foreach (var share in shares)
                expense.AddSplit(share.UserId, share.Amount);

            expense.ValidateSplits();

            await _expenseRepository.AddAsync(expense, cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);

            return new CreateExpenseResult(
                expense.Id,
                expense.GroupId,
                expense.PaidByUserId,
                expense.Description,
                expense.Amount,
                expense.SplitType.ToString(),
                expense.CreatedAt,
                expense.Splits
                    .Select(x => new ExpenseSplitResult(x.UserId, x.Amount))
                    .ToList());
        }

        private static ValidationException Invalid(string field, string message) =>
            new(new Dictionary<string, string[]> { [field] = [message] });
    }
}
