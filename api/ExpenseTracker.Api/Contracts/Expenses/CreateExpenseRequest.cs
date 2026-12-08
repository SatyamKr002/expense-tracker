using ExpenseTracker.Domain.Enums;
using System.ComponentModel.DataAnnotations;

namespace ExpenseTracker.Api.Contracts.Expenses
{
    public sealed class ExpenseParticipantRequest
    {
        public Guid UserId { get; init; }
        public decimal? Value { get; init; }
    }

    public sealed class CreateExpenseRequest
    {
        public Guid PaidByUserId { get; init; }

        [Required]
        [MaxLength(250)]
        public string Description { get; init; } = string.Empty;

        [Range(typeof(decimal),"0.01","999999999999999")]
        public decimal Amount { get; init; }
        public SplitType SplitType { get; init; }

        [Required]
        [MinLength(1)]
        public List<ExpenseParticipantRequest> Participants { get; init; } = [];
    }
}
