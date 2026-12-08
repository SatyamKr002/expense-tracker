using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Domain.Services;
using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Balances.GetGroupBalances
{
    public sealed class GetGroupBalancesHandler
    {
        private readonly IGroupRepository _groupRepository;
        private readonly IExpenseRepository _expenseRepository;
        private readonly ISettlementRepository _settlementRepository;
        private readonly ICurrentUser _currentUser;

        public GetGroupBalancesHandler(IGroupRepository groupRepository, 
            IExpenseRepository expenseRepository, 
            ISettlementRepository settlementRepository, 
            ICurrentUser currentUser)
        {
            _groupRepository = groupRepository;
            _expenseRepository = expenseRepository;
            _settlementRepository = settlementRepository;
            _currentUser = currentUser;
        }

        public async Task<GetGroupBalancesResult> HandleAsync(
            GetGroupBalancesQuery query, CancellationToken cancellationToken = default)
        {
            var group =
                await _groupRepository.GetByIdWithMembersAsync(query.GroupId, cancellationToken);

            if (group is null)
            {
                throw new NotFoundException(
                    "Group",
                    query.GroupId);
            }

            if (!group.HasMember(_currentUser.UserId))
            {
                throw new ForbiddenException(
                    "You are not a member of this group.");
            }

            var expenses =
                await _expenseRepository.GetByGroupIdAsync(query.GroupId, cancellationToken);
            
            var settlements =
                await _settlementRepository.GetByGroupIdAsync(query.GroupId, cancellationToken);

            var calculatedBalances =
                BalanceCalculator.Calculate(expenses,settlements);

            var balanceDictionary =
                calculatedBalances.ToDictionary(
                    x => x.UserId,
                    x => x.Balance);

            var balances = group.Members
                .Select(memeber => new UserBalance(
                    memeber.UserId,
                    balanceDictionary.GetValueOrDefault(
                        memeber.UserId)))
                .ToList();

            var debts = 
                BalanceCalculator.SimplifyDebts(balances);

            return new GetGroupBalancesResult(
                query.GroupId,
                balances.Select(x => new UserBalanceResult(
                    x.UserId, x.Balance)).ToList(),
                debts.Select(x => new DebtResult(
                    x.FromUserId, x.ToUserId, x.Amount)).ToList());
        }
    }
}
