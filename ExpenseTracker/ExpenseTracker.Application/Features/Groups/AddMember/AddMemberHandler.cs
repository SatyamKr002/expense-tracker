using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;
using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Features.Groups.AddMember
{
    public sealed class AddMemberHandler
    {
        private readonly IGroupRepository _groupRepository;
        private readonly IUserRepository _userRepository;
        private readonly ICurrentUser _currentUser;
        private readonly IUnitOfWork _unitOfWork;
        public AddMemberHandler(
            IGroupRepository groupRepository,
            IUserRepository userRepository,
            ICurrentUser currentUser,
            IUnitOfWork unitOfWork)
        {
            _groupRepository = groupRepository;
            _userRepository = userRepository;
            _currentUser = currentUser;
            _unitOfWork = unitOfWork;
        }

        public async Task HandleAsync(
        AddMemberCommand command,
        CancellationToken cancellationToken = default)
        {
            var group =
                await _groupRepository.GetByIdWithMembersAsync(
                    command.GroupId,
                    cancellationToken);

            if (group is null)
            {
                throw new NotFoundException(
                    "Group",
                    command.GroupId);
            }

            if (group.CreatedByUserId != _currentUser.UserId)
            {
                throw new ForbiddenException(
                    "Only the group creator can add members.");
            }

            var user =
                await _userRepository.GetByIdAsync(
                    command.UserId,
                    cancellationToken);

            if (user is null)
            {
                throw new NotFoundException(
                    "User",
                    command.UserId);
            }

            group.AddMember(command.UserId);

            await _unitOfWork.SaveChangesAsync(
                cancellationToken);
        }
    }
}
