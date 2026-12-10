using ExpenseTracker.Domain.Exceptions;
using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Domain.Entities
{
    public class Group
    {
        private readonly List<GroupMember> _members = [];
        public Guid Id { get; private set; }
        public string Name { get; private set; } = string.Empty;
        public Guid CreatedByUserId { get; private set; }
        public DateTime CreatedAt { get; private set; }

        public IReadOnlyCollection<GroupMember> Members => _members;

        private Group() { }

        public Group(string name, Guid createdByUserId)
        {
            if (string.IsNullOrWhiteSpace(name))
                throw new ArgumentException(
                    "Group name is required.",
                    nameof(name));

            if (createdByUserId == Guid.Empty)
                throw new ArgumentException(
                    "Creator is required.",
                    nameof(createdByUserId));

            Id = Guid.NewGuid();
            Name = name;
            CreatedByUserId = createdByUserId;
            CreatedAt = DateTime.UtcNow;

            AddMember(createdByUserId);
        }

        public const int NameMaxLength = 150;

        public void Rename(string name)
        {
            name = name?.Trim() ?? string.Empty;

            if (name.Length == 0)
                throw new GroupValidationException("Group name is required.");

            if (name.Length > NameMaxLength)
                throw new GroupValidationException(
                    $"Group name can be at most {NameMaxLength} characters.");

            Name = name;
        }

        public void AddMember(Guid userId)
        {
            if(userId == Guid.Empty)
                throw new ArgumentException(
                    "User is required.",
                    nameof(userId));

            if (_members.Any(x => x.UserId == userId))
                throw new DuplicateMemberException(userId);

            _members.Add(new GroupMember(Id, userId));
        }

        public void RemoveMember(Guid userId)
        {
            if (userId == CreatedByUserId)
                throw new InvalidMemberOperationException(
                    "The group creator cannot be removed from the group.");

            var member = _members.FirstOrDefault(x => x.UserId == userId)
                ?? throw new InvalidMemberOperationException(
                    "User is not a member of this group.");

            _members.Remove(member);
        }

        public bool HasMember(Guid userId)
        {
            return _members.Any(x => x.UserId == userId);
        }
    }
}
