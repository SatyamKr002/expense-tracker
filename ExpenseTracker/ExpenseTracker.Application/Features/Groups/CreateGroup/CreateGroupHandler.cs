using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Domain.Entities;
using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Groups.CreateGroup
{
    public sealed class CreateGroupHandler
    {
        private readonly IUserRepository _userRepository;
        private readonly IGroupRepository _groupRepository;
        private readonly ICurrentUser _currentUser;
        private readonly IUnitOfWork _unitOfWork;

        public CreateGroupHandler(IUserRepository userRepository, 
            IGroupRepository groupRepository, ICurrentUser currentUser, IUnitOfWork unitOfWork)
        {
            _userRepository = userRepository;
            _groupRepository = groupRepository;
            _currentUser = currentUser;
            _unitOfWork = unitOfWork;
        }

        public async Task<CreateGroupResult> HandleAsync(CreateGroupCommand command, CancellationToken cancellationToken = default)
        {
            var userId = _currentUser.UserId;

            var creator = await _userRepository.GetByIdAsync(userId, cancellationToken);

            if (creator is null)
            {
                throw new NotFoundException(
                    "User",
                   userId);
            }

            var group = new Group(command.Name, userId);

            await _groupRepository.AddAsync(group, cancellationToken);

            await _unitOfWork.SaveChangesAsync(cancellationToken);

            return new CreateGroupResult(group.Id, group.Name, group.CreatedByUserId, group.CreatedAt);
        }
    }
}
