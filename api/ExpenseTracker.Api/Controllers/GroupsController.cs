using ExpenseTracker.Api.Contracts.Groups;
using ExpenseTracker.Application.Features.Groups.AddMember;
using ExpenseTracker.Application.Features.Groups.CreateGroup;
using ExpenseTracker.Application.Features.Groups.GetGroup;
using ExpenseTracker.Application.Features.Groups.GetUserGroups;
using ExpenseTracker.Application.Features.Groups.RemoveMember;
using ExpenseTracker.Application.Features.Groups.RenameGroup;
using ExpenseTracker.Application.Features.Groups.DeleteGroup;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ExpenseTracker.Api.Controllers
{
    [ApiController]
    [Authorize]
    [Route("api/groups")]
    public class GroupsController : ControllerBase
    {
        private readonly CreateGroupHandler _createGroupHandler;
        private readonly AddMemberHandler _addMemberHandler;
        private readonly RemoveMemberHandler _removeMemberHandler;
        private readonly GetGroupHandler _getGroupHandler;
        private readonly GetUserGroupsHandler _getUserGroupsHandler;
        private readonly RenameGroupHandler _renameGroupHandler;
        private readonly DeleteGroupHandler _deleteGroupHandler;

        public GroupsController(
            CreateGroupHandler createGroupHandler,
            AddMemberHandler addMemberHandler,
            RemoveMemberHandler removeMemberHandler,
            GetGroupHandler getGroupHandler,
            GetUserGroupsHandler getUserGroupsHandler,
            RenameGroupHandler renameGroupHandler,
            DeleteGroupHandler deleteGroupHandler)
        {
            _createGroupHandler = createGroupHandler;
            _addMemberHandler = addMemberHandler;
            _removeMemberHandler = removeMemberHandler;
            _getGroupHandler = getGroupHandler;
            _getUserGroupsHandler = getUserGroupsHandler;
            _renameGroupHandler = renameGroupHandler;
            _deleteGroupHandler = deleteGroupHandler;
        }

        [HttpPut("{groupId:guid}")]
        public async Task<IActionResult> Rename(
            Guid groupId,
            RenameGroupRequest request,
            CancellationToken cancellationToken)
        {
            await _renameGroupHandler.HandleAsync(new RenameGroupCommand(groupId, request.Name), cancellationToken);
            return NoContent();
        }

        [HttpDelete("{groupId:guid}")]
        public async Task<IActionResult> Delete(Guid groupId, CancellationToken cancellationToken)
        {
            await _deleteGroupHandler.HandleAsync(new DeleteGroupCommand(groupId), cancellationToken);
            return NoContent();
        }

        /// <summary>Groups the signed-in user belongs to.</summary>
        [HttpGet]
        public async Task<ActionResult<IReadOnlyList<UserGroupResult>>> GetMine(
            CancellationToken cancellationToken)
        {
            var result = await _getUserGroupsHandler.HandleAsync(
                new GetUserGroupsQuery(),
                cancellationToken);

            return Ok(result);
        }

        [HttpPost]
        public async Task<ActionResult<CreateGroupResult>> Create(
            CreateGroupRequest request,
            CancellationToken cancellationToken)
        {
            var result = await _createGroupHandler.HandleAsync(
                new CreateGroupCommand(request.Name),
                cancellationToken);

            return Created($"/api/groups/{result.Id}", result);
        }

        [HttpGet("{groupId:guid}")]
        public async Task<ActionResult<GetGroupResult>> GetById(
            Guid groupId,
            CancellationToken cancellationToken)
        {
            var result = await _getGroupHandler.HandleAsync(
                new GetGroupQuery(groupId),
                cancellationToken);

            return Ok(result);
        }

        [HttpPost("{groupId:guid}/members")]
        public async Task<IActionResult> AddMember(
            Guid groupId,
            AddGroupMemberRequest request,
            CancellationToken cancellationToken)
        {
            await _addMemberHandler.HandleAsync(
                new AddMemberCommand(groupId, request.UserId),
                cancellationToken);

            return NoContent();
        }

        /// <summary>
        /// Remove a member (group creator only), or leave the group by passing
        /// your own user id. The member must be settled up.
        /// </summary>
        [HttpDelete("{groupId:guid}/members/{userId:guid}")]
        public async Task<IActionResult> RemoveMember(
            Guid groupId,
            Guid userId,
            CancellationToken cancellationToken)
        {
            await _removeMemberHandler.HandleAsync(
                new RemoveMemberCommand(groupId, userId),
                cancellationToken);

            return NoContent();
        }
    }
}
