using ExpenseTracker.Application.Abstractions.Ai;
using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Domain.Common;

namespace ExpenseTracker.Application.Features.Ai.ParseExpense
{
    /// <param name="Text">The sentence the user typed or spoke.</param>
    /// <param name="GroupId">Set for a group expense, so names can be matched to members.</param>
    /// <param name="Today">The user's local date; the server's UTC date when missing.</param>
    public sealed record ParseExpenseCommand(string Text, Guid? GroupId, DateOnly? Today);

    /// <param name="Source">"ai" when the model answered, "rules" when the offline parser did.</param>
    public sealed record ParseExpenseResult(
        decimal? Amount,
        string? Description,
        string? Merchant,
        string? Category,
        DateOnly? Date,
        Guid? PaidByUserId,
        IReadOnlyList<Guid> SplitWithUserIds,
        string Source);

    /// <summary>
    /// Turns "Spent 450 on pizza at Dominos yesterday" into form fields.
    /// Tries the AI model first and falls back to rules. Nothing is saved:
    /// the user reviews the filled form and submits it themselves.
    /// </summary>
    public sealed class ParseExpenseHandler
    {
        public const int MaxTextLength = 500;

        public static IReadOnlyList<string> Categories => ExpenseCategories.All;

        private readonly IExpenseTextParser _aiParser;
        private readonly IGroupRepository _groupRepository;
        private readonly IUserRepository _userRepository;
        private readonly ICurrentUser _currentUser;

        public ParseExpenseHandler(
            IExpenseTextParser aiParser,
            IGroupRepository groupRepository,
            IUserRepository userRepository,
            ICurrentUser currentUser)
        {
            _aiParser = aiParser;
            _groupRepository = groupRepository;
            _userRepository = userRepository;
            _currentUser = currentUser;
        }

        public async Task<ParseExpenseResult> HandleAsync(
            ParseExpenseCommand command,
            CancellationToken cancellationToken = default)
        {
            var text = (command.Text ?? string.Empty).Trim();

            if (text.Length == 0 || text.Length > MaxTextLength)
                throw new ValidationException(new Dictionary<string, string[]>
                {
                    ["text"] = [$"Say or type the expense in 1 to {MaxTextLength} characters."]
                });

            var today = command.Today ?? DateOnly.FromDateTime(DateTime.UtcNow);
            var people = await LoadPeopleAsync(command.GroupId, cancellationToken);

            var input = new ExpenseParseInput(
                text,
                today,
                Categories,
                people.Where(p => p.UserId != _currentUser.UserId).Select(p => p.Name).ToList());

            ExpenseParseOutput? output = null;
            var source = "rules";

            if (_aiParser.IsEnabled)
            {
                output = await _aiParser.ParseAsync(input, cancellationToken);
                if (output is not null) source = "ai";
            }

            output ??= RuleBasedExpenseParser.Parse(input);

            var paidBy = ResolvePerson(output.PaidBy, people);
            var splitWith = output.SplitWith
                .Select(name => ResolvePerson(name, people))
                .OfType<Guid>()
                .Distinct()
                .ToList();

            if (paidBy is Guid payer && splitWith.Count > 0 && !splitWith.Contains(payer))
                splitWith.Insert(0, payer);

            return new ParseExpenseResult(
                CleanAmount(output.Amount),
                CleanText(output.Description, 250),
                CleanText(output.Merchant, 100),
                CleanCategory(output.Category),
                CleanDate(output.Date, today),
                paidBy,
                splitWith,
                source);
        }

        private sealed record Person(Guid UserId, string Name);

        private async Task<IReadOnlyList<Person>> LoadPeopleAsync(Guid? groupId, CancellationToken cancellationToken)
        {
            if (groupId is null)
                return [];

            var group = await _groupRepository.GetByIdWithMembersAsync(groupId.Value, cancellationToken)
                ?? throw new NotFoundException("Group not found.");

            if (!group.HasMember(_currentUser.UserId))
                throw new ForbiddenException("You are not a member of this group.");

            var users = await _userRepository.GetByIdsAsync(
                group.Members.Select(m => m.UserId),
                cancellationToken);

            return users.Select(u => new Person(u.Id, u.Name)).ToList();
        }

        /// <summary>"me" is the signed-in user; otherwise full name, then unique first name.</summary>
        private Guid? ResolvePerson(string? name, IReadOnlyList<Person> people)
        {
            if (string.IsNullOrWhiteSpace(name) || people.Count == 0)
                return null;

            name = name.Trim();

            if (name.Equals("me", StringComparison.OrdinalIgnoreCase) ||
                name.Equals("i", StringComparison.OrdinalIgnoreCase))
                return _currentUser.UserId;

            var exact = people.Where(p => p.Name.Equals(name, StringComparison.OrdinalIgnoreCase)).ToList();
            if (exact.Count == 1) return exact[0].UserId;

            var first = name.Split(' ', StringSplitOptions.RemoveEmptyEntries)[0];
            var byFirst = people
                .Where(p => p.Name.Split(' ', StringSplitOptions.RemoveEmptyEntries)[0]
                    .Equals(first, StringComparison.OrdinalIgnoreCase))
                .ToList();

            return byFirst.Count == 1 ? byFirst[0].UserId : null;
        }

        private static decimal? CleanAmount(decimal? amount)
        {
            if (amount is not > 0 || amount > 100_000_000m)
                return null;

            return Math.Round(amount.Value, 2, MidpointRounding.AwayFromZero);
        }

        private static string? CleanText(string? value, int maxLength)
        {
            if (string.IsNullOrWhiteSpace(value))
                return null;

            var trimmed = value.Trim();
            return trimmed.Length <= maxLength ? trimmed : trimmed[..maxLength];
        }

        private static string? CleanCategory(string? category) =>
            category is null ? null : ExpenseCategories.Normalize(category) ?? ExpenseCategories.Other;

        /// <summary>Expenses are in the past: drop dates in the future or over a year ago.</summary>
        private static DateOnly? CleanDate(DateOnly? date, DateOnly today) =>
            date is { } d && d <= today && d >= today.AddYears(-1) ? d : null;
    }
}
