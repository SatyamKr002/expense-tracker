using ExpenseTracker.Api.Authentication;
using ExpenseTracker.Api.ExceptionHandling;
using ExpenseTracker.Application;
using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Infrastructure;
using ExpenseTracker.Infrastructure.Persistence;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.EntityFrameworkCore;
using Microsoft.OpenApi;
using System.Security.Claims;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using ExpenseTracker.Api.Controllers;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.

builder.Services
    .AddControllers()
    .AddJsonOptions(options =>
    {
        // Accept and return enums as names ("Equal", "Exact", "Percentage", "Shares").
        // Numeric values are still accepted for backwards compatibility.
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });

var allowedOrigins =
    builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:5173"];

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy
            .WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            // Lets the browser send and receive the refresh-token cookie.
            .AllowCredentials();
    });
});

builder.Services.Configure<RefreshCookieOptions>(
    builder.Configuration.GetSection(RefreshCookieOptions.SectionName));

// Each AI call uses the free-tier quota of the configured provider, so
// every user gets a small budget per minute.
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    options.AddPolicy(AiController.RateLimitPolicy, httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            httpContext.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "anonymous",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = builder.Configuration.GetValue("Ai:RequestsPerMinute", 15),
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));

    // Login and register are open to anyone, so they are limited per IP
    // address. This slows down password guessing and mass sign-ups.
    options.AddPolicy(AuthController.RateLimitPolicy, httpContext =>
        RateLimitPartition.GetSlidingWindowLimiter(
            httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new SlidingWindowRateLimiterOptions
            {
                PermitLimit = builder.Configuration.GetValue("Auth:RequestsPerMinute", 10),
                Window = TimeSpan.FromMinutes(1),
                SegmentsPerWindow = 6,
                QueueLimit = 0
            }));

    options.OnRejected = async (context, cancellationToken) =>
    {
        var response = context.HttpContext.Response;

        response.Headers.RetryAfter = context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter)
            ? ((int)Math.Ceiling(retryAfter.TotalSeconds)).ToString()
            : "60";

        var isAuth = context.HttpContext.Request.Path.StartsWithSegments("/api/auth");

        await response.WriteAsJsonAsync(new
        {
            status = 429,
            title = "Too many requests",
            detail = isAuth
                ? "Too many sign-in attempts. Please wait a minute and try again."
                : "Too many AI requests. Please wait a minute and try again."
        }, cancellationToken);
    };
});

builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

builder.Services.AddProblemDetails();

builder.Services.AddApplication();

builder.Services.AddInfrastructure(builder.Configuration);

builder.Services.AddHttpContextAccessor();

builder.Services.AddScoped<ICurrentUser, CurrentUser>();

builder.Services
    .AddHealthChecks()
    .AddDbContextCheck<AppDbContext>(tags: ["ready"]);

// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi(options =>
{
    options.AddDocumentTransformer((document, context, cancellationToken) =>
    {
        document.Components ??= new OpenApiComponents();

        document.Components.SecuritySchemes ??=
            new Dictionary<string, IOpenApiSecurityScheme>();

        document.Components.SecuritySchemes["Bearer"] =
            new OpenApiSecurityScheme
            {
                Type = SecuritySchemeType.Http,
                Scheme = "bearer",
                BearerFormat = "JWT",
                Description = "Enter your JWT access token."
            };

        document.Security ??=
            new List<OpenApiSecurityRequirement>();

        document.Security.Add(
            new OpenApiSecurityRequirement
            {
                [new OpenApiSecuritySchemeReference(
                    "Bearer",
                    document)] = []
            });

        return Task.CompletedTask;
    });
});

var app = builder.Build();

// Apply pending migrations on startup. If this fails (database unreachable,
// bad connection string, broken migration) the app stops with the error
// instead of running against a database with the wrong schema.
if (app.Configuration.GetValue("Database:MigrateOnStartup", true))
{
    using var scope = app.Services.CreateScope();

    var dbContext = scope.ServiceProvider
        .GetRequiredService<AppDbContext>();

    dbContext.Database.Migrate();
}

app.UseExceptionHandler();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();

    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint(
            "/openapi/v1.json",
            "ExpenseTracker API v1");
    });
}

app.UseHttpsRedirection();

app.UseCors("AllowFrontend");

app.UseAuthentication();

app.UseAuthorization();

app.UseRateLimiter();

app.MapControllers();

app.MapHealthChecks("/health/live", new HealthCheckOptions
    {
        Predicate = _ => false
    })
    .AllowAnonymous()
    .DisableRateLimiting();

app.MapHealthChecks("/health/ready", new HealthCheckOptions
    {
        Predicate = check => check.Tags.Contains("ready")
    })
    .AllowAnonymous()
    .DisableRateLimiting();

app.Run();
