using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Domain.Entities;

namespace ExpenseTracker.Tests.Application;

/// <summary>Very small in-memory stand-ins for the persistence layer.</summary>
internal sealed class FakeStore : IUnitOfWork
{
    public List<User> Users { get; } = [];
    public List<Group> Groups { get; } = [];
    public List<Expense> Expenses { get; } = [];
    public List<Settlement> Settlements { get; } = [];
    public List<RefreshToken> RefreshTokens { get; } = [];
    public List<PersonalExpense> PersonalExpenses { get; } = [];
    public int SaveCount { get; private set; }

    public Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        SaveCount++;
        return Task.FromResult(1);
    }

    public User AddUser(string name)
    {
        var user = new User(name, $"{name.ToLowerInvariant()}@example.com", "hash");
        Users.Add(user);
        return user;
    }
}

internal sealed class FakeCurrentUser(Guid userId) : ICurrentUser
{
    public Guid UserId { get; set; } = userId;
}

internal sealed class FakeUserRepository(FakeStore store) : IUserRepository
{
    public Task<User?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
        Task.FromResult(store.Users.FirstOrDefault(x => x.Id == id));

    public Task<IReadOnlyList<User>> GetByIdsAsync(IEnumerable<Guid> ids, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<User>>(store.Users.Where(x => ids.Contains(x.Id)).ToList());

    public Task<User?> GetByEmailAsync(string email, CancellationToken ct = default) =>
        Task.FromResult(store.Users.FirstOrDefault(x => x.Email == email));

    public Task AddAsync(User user, CancellationToken ct = default)
    {
        store.Users.Add(user);
        return Task.CompletedTask;
    }
}

internal sealed class FakeGroupRepository(FakeStore store) : IGroupRepository
{
    public Task<Group?> GetByIdWithMembersAsync(Guid id, CancellationToken ct = default) =>
        Task.FromResult(store.Groups.FirstOrDefault(x => x.Id == id));

    public Task<IReadOnlyList<Group>> GetByUserIdAsync(Guid userId, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<Group>>(store.Groups.Where(x => x.HasMember(userId)).ToList());

    public Task AddAsync(Group group, CancellationToken ct = default)
    {
        store.Groups.Add(group);
        return Task.CompletedTask;
    }

    public void Remove(Group group)
    {
        store.Groups.Remove(group);
        store.Expenses.RemoveAll(x => x.GroupId == group.Id);
        store.Settlements.RemoveAll(x => x.GroupId == group.Id);
    }
}

internal sealed class FakeExpenseRepository(FakeStore store) : IExpenseRepository
{
    public Task<Expense?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
        Task.FromResult(store.Expenses.FirstOrDefault(x => x.Id == id));

    public Task<IReadOnlyList<Expense>> GetByGroupIdAsync(Guid groupId, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<Expense>>(store.Expenses.Where(x => x.GroupId == groupId).ToList());

    public Task<(IReadOnlyList<Expense> Items, int TotalCount)> GetPageByGroupIdAsync(
        Guid groupId, int skip, int take, CancellationToken ct = default)
    {
        var all = store.Expenses.Where(x => x.GroupId == groupId)
            .OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id).ToList();
        return Task.FromResult<(IReadOnlyList<Expense>, int)>((all.Skip(skip).Take(take).ToList(), all.Count));
    }

    public Task<(int Count, decimal Total)> GetTotalsByGroupIdAsync(Guid groupId, CancellationToken ct = default)
    {
        var all = store.Expenses.Where(x => x.GroupId == groupId).ToList();
        return Task.FromResult((all.Count, all.Sum(x => x.Amount)));
    }

    public Task AddAsync(Expense expense, CancellationToken ct = default)
    {
        store.Expenses.Add(expense);
        return Task.CompletedTask;
    }

    public Task<Expense?> GetForUpdateAsync(Guid id, CancellationToken ct = default) => GetByIdAsync(id, ct);

    public void Update(Expense expense) { }

    public void Remove(Expense expense) => store.Expenses.Remove(expense);
}

internal sealed class FakeSettlementRepository(FakeStore store) : ISettlementRepository
{
    public Task<IReadOnlyList<Settlement>> GetByGroupIdAsync(Guid groupId, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<Settlement>>(store.Settlements.Where(x => x.GroupId == groupId).ToList());

    public Task<Settlement?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
        Task.FromResult(store.Settlements.FirstOrDefault(x => x.Id == id));

    public Task AddAsync(Settlement settlement, CancellationToken ct = default)
    {
        store.Settlements.Add(settlement);
        return Task.CompletedTask;
    }

    public void Remove(Settlement settlement) => store.Settlements.Remove(settlement);
}

internal sealed class FakeRefreshTokenRepository(FakeStore store) : IRefreshTokenRepository
{
    public Task<RefreshToken?> GetByHashAsync(string tokenHash, CancellationToken ct = default) =>
        Task.FromResult(store.RefreshTokens.FirstOrDefault(x => x.TokenHash == tokenHash));

    public Task<IReadOnlyList<RefreshToken>> GetUnrevokedByUserIdAsync(Guid userId, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<RefreshToken>>(
            store.RefreshTokens.Where(x => x.UserId == userId && !x.IsRevoked).ToList());

    public Task AddAsync(RefreshToken refreshToken, CancellationToken ct = default)
    {
        store.RefreshTokens.Add(refreshToken);
        return Task.CompletedTask;
    }
}

/// <summary>Readable stand-in: tokens are unique strings, the "hash" is a prefix.</summary>
internal sealed class FakeRefreshTokenGenerator : IRefreshTokenGenerator
{
    public TimeSpan Lifetime => TimeSpan.FromDays(7);
    public string Generate() => Guid.NewGuid().ToString("N");
    public string Hash(string token) => "hash:" + token;
}

internal sealed class FakeTokenProvider : ITokenProvider
{
    public string Create(User user) => $"access:{user.Id}:{Guid.NewGuid():N}";
}

internal sealed class FakePasswordHasher : IPasswordHasher
{
    public string Hash(string password) => "pw:" + password;
    public bool Verify(string password, string passwordHash) => passwordHash == "pw:" + password;
}

internal sealed class FakePersonalExpenseRepository(FakeStore store) : IPersonalExpenseRepository
{
    public Task<(IReadOnlyList<PersonalExpense> Items, int TotalCount)> GetPageAsync(
        Guid userId, PersonalExpenseFilter filter, int skip, int take, CancellationToken ct = default)
    {
        var all = store.PersonalExpenses
            .Where(x => x.UserId == userId)
            .Where(x => filter.Category == null || x.Category == filter.Category)
            .Where(x => filter.From == null || x.Date >= filter.From)
            .Where(x => filter.Until == null || x.Date < filter.Until)
            .Where(x => filter.Search == null
                || x.Description.Contains(filter.Search, StringComparison.OrdinalIgnoreCase)
                || (x.Notes ?? "").Contains(filter.Search, StringComparison.OrdinalIgnoreCase))
            .OrderByDescending(x => x.Date).ThenByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id)
            .ToList();
        return Task.FromResult<(IReadOnlyList<PersonalExpense>, int)>((all.Skip(skip).Take(take).ToList(), all.Count));
    }

    public Task<IReadOnlyList<PersonalExpenseMonthTotal>> GetMonthTotalsAsync(
        Guid userId, DateOnly from, DateOnly until, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<PersonalExpenseMonthTotal>>(store.PersonalExpenses
            .Where(x => x.UserId == userId && x.Date >= from && x.Date < until)
            .GroupBy(x => (x.Date.Year, x.Date.Month, x.Category))
            .Select(g => new PersonalExpenseMonthTotal(g.Key.Year, g.Key.Month, g.Key.Category, g.Sum(x => x.Amount), g.Count()))
            .ToList());

    public Task<(int Count, decimal Total)> GetAllTimeTotalsAsync(Guid userId, CancellationToken ct = default)
    {
        var mine = store.PersonalExpenses.Where(x => x.UserId == userId).ToList();
        return Task.FromResult((mine.Count, mine.Sum(x => x.Amount)));
    }

    public Task<PersonalExpense?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
        Task.FromResult(store.PersonalExpenses.FirstOrDefault(x => x.Id == id));

    public Task AddAsync(PersonalExpense expense, CancellationToken ct = default)
    {
        store.PersonalExpenses.Add(expense);
        return Task.CompletedTask;
    }

    public void Remove(PersonalExpense expense) => store.PersonalExpenses.Remove(expense);
}
