using System.ComponentModel.DataAnnotations;

namespace ExpenseTracker.Api.Contracts.Settlements
{
    public sealed class CreateSettlementRequest
    {
        public Guid PaidByUserId { get; init; }

        public Guid PaidToUserId { get; init; }

        [Range(typeof(decimal), "0.01", "999999999999999")]
        public decimal Amount { get; init; }
    }
}
