using ExpenseTracker.Application.Abstractions.Ai;
using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Application.Features.Ai.ParseExpense;
using ExpenseTracker.Domain.Entities;
using ExpenseTracker.Infrastructure.Ai;
using ExpenseTracker.Tests.Application;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using System.Net;
using System.Text;
using System.Text.Json.Nodes;

namespace ExpenseTracker.Tests.Ai;

public class RuleBasedParserTests
{
    private static readonly DateOnly Today = new(2026, 12, 8); // a Tuesday

    private static ExpenseParseOutput Parse(string text, params string[] people) =>
        RuleBasedExpenseParser.Parse(new ExpenseParseInput(text, Today, ParseExpenseHandler.Categories, people));

    [Fact]
    public void Parses_the_resume_example()
    {
        var r = Parse("Spent $45 on groceries at Walmart yesterday");

        Assert.Equal(45m, r.Amount);
        Assert.Equal("Groceries", r.Description);
        Assert.Equal("Walmart", r.Merchant);
        Assert.Equal("Food", r.Category);
        Assert.Equal(Today.AddDays(-1), r.Date);
    }

    [Theory]
    [InlineData("paid ₹1,250 for cab", 1250)]
    [InlineData("uber 1.2k", 1200)]
    [InlineData("rent 15000 rupees", 15000)]
    [InlineData("3 days ago 250 on movie", 250)]
    [InlineData("coffee 99.50", 99.50)]
    public void Finds_amounts(string text, decimal expected) =>
        Assert.Equal(expected, Parse(text).Amount);

    [Theory]
    [InlineData("kal 500 ka petrol", -1)]
    [InlineData("parso dinner 800", -2)]
    [InlineData("aaj chai 20", 0)]
    [InlineData("movie 3 days ago 300", -3)]
    [InlineData("last sunday pizza 400", -2)]
    public void Resolves_relative_dates(string text, int offset) =>
        Assert.Equal(Today.AddDays(offset), Parse(text).Date);

    [Theory]
    [InlineData("kal 500 ka petrol", "Transport")]
    [InlineData("netflix 649", "Entertainment")]
    [InlineData("electricity bill 2300", "Bills")]
    [InlineData("something random 100", "Other")]
    public void Picks_categories(string text, string category) =>
        Assert.Equal(category, Parse(text).Category);

    [Theory]
    [InlineData("netflix 649", "Netflix")]
    [InlineData("uber 1.2k", "Uber")]
    [InlineData("kal 500 ka petrol", "Petrol")]
    public void Describes_by_keyword_when_no_phrase(string text, string description) =>
        Assert.Equal(description, Parse(text).Description);

    [Fact]
    public void Finds_payer_and_people()
    {
        var r = Parse("Bob paid 900 for dinner, split with Carol", "Bob Smith", "Carol", "Dave");

        Assert.Equal("Bob Smith", r.PaidBy);
        Assert.Equal(["Bob Smith", "me", "Carol"], r.SplitWith);
    }
}

public class ParseExpenseHandlerTests
{
    private sealed class FakeAi(ExpenseParseOutput? answer, bool enabled = true) : IExpenseTextParser
    {
        public bool IsEnabled => enabled;
        public ExpenseParseInput? LastInput { get; private set; }

        public Task<ExpenseParseOutput?> ParseAsync(ExpenseParseInput input, CancellationToken ct = default)
        {
            LastInput = input;
            return Task.FromResult(answer);
        }
    }

    private readonly FakeStore _store = new();
    private readonly User _alice, _bob, _carol, _outsider;
    private readonly Group _group;

    public ParseExpenseHandlerTests()
    {
        _alice = _store.AddUser("Alice");
        _bob = _store.AddUser("Bob");
        _carol = _store.AddUser("Carol");
        _outsider = _store.AddUser("Zed");
        _group = new Group("Trip", _alice.Id);
        _group.AddMember(_bob.Id);
        _group.AddMember(_carol.Id);
        _store.Groups.Add(_group);
    }

    private ParseExpenseHandler Handler(IExpenseTextParser ai, User? as_ = null) => new(
        ai, new FakeGroupRepository(_store), new FakeUserRepository(_store), new FakeCurrentUser((as_ ?? _alice).Id));

    [Fact]
    public async Task Uses_ai_and_maps_names_to_members()
    {
        var ai = new FakeAi(new ExpenseParseOutput(
            900.456m, "Dinner", "Barbeque Nation", "food", new DateOnly(2026, 12, 7), "bob", ["me", "Bob", "carol", "Nobody"]));

        var r = await Handler(ai).HandleAsync(new("Bob ne 900 diye dinner ke", _group.Id, new DateOnly(2026, 12, 8)));

        Assert.Equal("ai", r.Source);
        Assert.Equal(900.46m, r.Amount);
        Assert.Equal("Food", r.Category);
        Assert.Equal(_bob.Id, r.PaidByUserId);
        Assert.Equal([_alice.Id, _bob.Id, _carol.Id], r.SplitWithUserIds);
        // The signed-in user is "me", not a name in the list.
        Assert.Equal(["Bob", "Carol"], ai.LastInput!.PeopleNames.Order());
    }

    [Fact]
    public async Task The_payer_always_shares_a_split_the_model_listed()
    {
        var ai = new FakeAi(new ExpenseParseOutput(
            2400m, "Scuba diving", null, "Entertainment", null, "Bob", ["me", "Carol"]));

        var r = await Handler(ai).HandleAsync(new("Bob paid 2400 for scuba diving, split with me and Carol", _group.Id, null));

        Assert.Equal(_bob.Id, r.PaidByUserId);
        Assert.Equal([_bob.Id, _alice.Id, _carol.Id], r.SplitWithUserIds);
    }

    [Fact]
    public async Task No_split_from_the_model_stays_empty()
    {
        var ai = new FakeAi(new ExpenseParseOutput(500m, "Petrol", null, "Transport", null, "Bob", []));

        var r = await Handler(ai).HandleAsync(new("Bob paid 500 for petrol", _group.Id, null));

        Assert.Equal(_bob.Id, r.PaidByUserId);
        Assert.Empty(r.SplitWithUserIds);
    }

    [Fact]
    public async Task Falls_back_to_rules_when_ai_fails_or_is_off()
    {
        var failed = await Handler(new FakeAi(null)).HandleAsync(new("pizza 400", null, null));
        var off = await Handler(new FakeAi(null, enabled: false)).HandleAsync(new("pizza 400", null, null));

        Assert.Equal(("rules", 400m), (failed.Source, failed.Amount));
        Assert.Equal(("rules", 400m), (off.Source, off.Amount));
    }

    [Fact]
    public async Task Drops_nonsense_from_the_model()
    {
        var today = new DateOnly(2026, 12, 8);
        var ai = new FakeAi(new ExpenseParseOutput(-5, "  ", null, "Crypto", today.AddDays(3), "Zed", ["Zed"]));

        var r = await Handler(ai).HandleAsync(new("whatever", _group.Id, today));

        Assert.Null(r.Amount);
        Assert.Null(r.Description);
        Assert.Equal("Other", r.Category);
        Assert.Null(r.Date);
        Assert.Null(r.PaidByUserId);
        Assert.Empty(r.SplitWithUserIds);
    }

    [Fact]
    public async Task Validates_text_and_group_access()
    {
        var ai = new FakeAi(null);

        await Assert.ThrowsAsync<ValidationException>(() => Handler(ai).HandleAsync(new("  ", null, null)));
        await Assert.ThrowsAsync<ValidationException>(() =>
            Handler(ai).HandleAsync(new(new string('a', ParseExpenseHandler.MaxTextLength + 1), null, null)));
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            Handler(ai, _outsider).HandleAsync(new("pizza 400", _group.Id, null)));
    }
}

public class OpenAiCompatibleParserTests
{
    private sealed class StubHandler(HttpStatusCode status, string body) : HttpMessageHandler
    {
        public HttpRequestMessage? Request { get; private set; }
        public string? RequestBody { get; private set; }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Request = request;
            RequestBody = request.Content is null ? null : await request.Content.ReadAsStringAsync(ct);
            return new HttpResponseMessage(status) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        }
    }

    private static readonly ExpenseParseInput Input =
        new("Spent 45 on groceries", new DateOnly(2026, 12, 8), ParseExpenseHandler.Categories, []);

    private static (OpenAiCompatibleExpenseParser, StubHandler) Create(HttpStatusCode status, string body, string apiKey = "key-123")
    {
        var stub = new StubHandler(status, body);
        var options = Options.Create(new AiOptions { BaseUrl = "https://api.example.com/v1/", Model = "test-model", ApiKey = apiKey });
        return (new OpenAiCompatibleExpenseParser(new HttpClient(stub), options, NullLogger<OpenAiCompatibleExpenseParser>.Instance), stub);
    }

    private static string Completion(string content) =>
        new JsonObject { ["choices"] = new JsonArray(new JsonObject { ["message"] = new JsonObject { ["content"] = content } }) }
            .ToJsonString();

    [Fact]
    public async Task Sends_an_openai_style_request_and_reads_the_json()
    {
        var (parser, stub) = Create(HttpStatusCode.OK, Completion(
            """{"amount":45,"description":"Groceries","merchant":null,"category":"Food","date":"2026-12-07","paidBy":"me","splitWith":[]}"""));

        var r = await parser.ParseAsync(Input);

        Assert.Equal("https://api.example.com/v1/chat/completions", stub.Request!.RequestUri!.ToString());
        Assert.Equal("Bearer key-123", stub.Request.Headers.Authorization!.ToString());
        var sent = JsonNode.Parse(stub.RequestBody!)!;
        Assert.Equal("test-model", sent["model"]!.GetValue<string>());
        Assert.Equal("json_object", sent["response_format"]!["type"]!.GetValue<string>());
        Assert.Equal("Spent 45 on groceries", sent["messages"]![1]!["content"]!.GetValue<string>());

        Assert.Equal(45m, r!.Amount);
        Assert.Equal(new DateOnly(2026, 12, 7), r.Date);
    }

    [Fact]
    public async Task Provider_errors_return_null()
    {
        var (parser, _) = Create(HttpStatusCode.TooManyRequests, """{"error":"rate limit"}""");
        Assert.Null(await parser.ParseAsync(Input));

        var (garbled, _) = Create(HttpStatusCode.OK, Completion("sorry, I can't"));
        Assert.Null(await garbled.ParseAsync(Input));
    }

    [Fact]
    public void Reads_sloppy_model_output()
    {
        var r = OpenAiCompatibleExpenseParser.ReadModelJson(
            "```json\n{\"amount\":\"₹1,200\",\"date\":\"yesterday\",\"splitWith\":[\"Bob\",null,5]}\n```")!;

        Assert.Equal(1200m, r.Amount);
        Assert.Null(r.Date);
        Assert.Equal(["Bob"], r.SplitWith);
    }

    [Fact]
    public void Disabled_without_key_unless_local()
    {
        Assert.False(new AiOptions { ApiKey = "" }.IsEnabled);
        Assert.True(new AiOptions { ApiKey = "k" }.IsEnabled);
        Assert.True(new AiOptions { BaseUrl = "http://localhost:11434/v1", ApiKey = "" }.IsEnabled);
    }
}
