using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Domain.Entities
{
    public class GroupMember
    {
        public Guid Id { get; private set; }
        public Guid GroupId { get; private set; }
        public Guid UserId { get; private set; }
        public DateTime JoinedAt { get; private set; }

        private GroupMember() { }

        internal GroupMember(Guid groupId, Guid userId)
        {
            if (groupId == Guid.Empty)
                throw new ArgumentException(
                    "Group is required.",
                    nameof(groupId));

            if (userId == Guid.Empty)
                throw new ArgumentException(
                    "User is required.",
                    nameof(userId));

            Id = Guid.NewGuid();
            GroupId = groupId;
            UserId = userId;
            JoinedAt = DateTime.UtcNow;
        }
    }
}
