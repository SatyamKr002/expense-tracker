using System.ComponentModel.DataAnnotations;

namespace ExpenseTracker.Api.Contracts.Groups
{
    public sealed class CreateGroupRequest
    {
        [Required]
        [MaxLength(150)]
        public string Name { get; init; } = string.Empty;
    }
}
