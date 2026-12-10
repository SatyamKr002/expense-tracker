using ExpenseTracker.Domain.Entities;
using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Abstractions.Persistence
{
    public interface ISettlementRepository
    {
        Task<IReadOnlyList<Settlement>> GetByGroupIdAsync(
            Guid groupId,
            CancellationToken cancellationToken = default);

        Task<Settlement?> GetByIdAsync(
            Guid id,
            CancellationToken cancellationToken = default);

        Task AddAsync(
            Settlement settlement,
            CancellationToken cancellationToken = default);

        void Remove(Settlement settlement);
    }
}
