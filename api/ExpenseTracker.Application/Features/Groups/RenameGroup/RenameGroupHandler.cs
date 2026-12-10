using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Common.Exceptions;

namespace ExpenseTracker.Application.Features.Groups.RenameGroup
{
    public sealed record RenameGroupCommand(Guid GroupId, string Name);

    public sealed class RenameGroupHandler
    {
        private readonly IGroupRepository _groupRepository;
        private readonly ICurrentUser _currentUser;
        private readonly IUnitOfWork _unitOfWork;

        public RenameGroupHandler(IGroupRepository groupRepository, ICurrentUser currentUser, IUnitOfWork unitOfWork)
        {
            _groupRepository = groupRepository;
            _currentUser = currentUser;
            _unitOfWork = unitOfWork;
        }

        public async Task HandleAsync(RenameGroupCommand command, CancellationToken cancellationToken = default)
        {
            var group = await _groupRepository.GetByIdWithMembersAsync(command.GroupId, cancellationToken)
                ?? throw new NotFoundException("Group", command.GroupId);

            if (!group.HasMember(_currentUser.UserId))
                throw new ForbiddenException("You are not a member of this group.");

            if (group.CreatedByUserId != _currentUser.UserId)
                throw new ForbiddenException("Only the group creator can rename the group.");

            group.Rename(command.Name);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }
    }
}
