using ExpenseTracker.Application.Abstractions.Authentication;
using ExpenseTracker.Application.Abstractions.Persistence;
using ExpenseTracker.Application.Abstractions.Ai;
using ExpenseTracker.Infrastructure.Ai;
using ExpenseTracker.Infrastructure.Authentication;
using ExpenseTracker.Infrastructure.Persistence;
using ExpenseTracker.Infrastructure.Repositories;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore; 
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Infrastructure
{
    public static class DependencyInjection
    {
        public static IServiceCollection AddInfrastructure(
            this IServiceCollection services,
            IConfiguration configuration)
        {
            var connectionString = configuration.GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException(
                    "Connection string 'DefaultConnection' was not found.");

            services.AddDbContext<AppDbContext>(options => options.UseSqlServer(connectionString));

            services.AddScoped<IUserRepository, UserRepository>();
            services.AddScoped<IGroupRepository, GroupRepository>();
            services.AddScoped<IExpenseRepository, ExpenseRepository>();
            services.AddScoped<ISettlementRepository, SettlementRepository>();
            services.AddScoped<IRefreshTokenRepository, RefreshTokenRepository>();
            services.AddScoped<IPersonalExpenseRepository, PersonalExpenseRepository>();

            services.Configure<JwtOptions>(configuration.GetSection(JwtOptions.SectionName));

            services.AddScoped<IPasswordHasher, PasswordHasher>();
            services.AddScoped<ITokenProvider, JwtTokenProvider>();
            services.AddSingleton<IRefreshTokenGenerator, RefreshTokenGenerator>();

            services.Configure<AiOptions>(configuration.GetSection(AiOptions.SectionName));
            services.AddHttpClient<IExpenseTextParser, OpenAiCompatibleExpenseParser>();


            var jwtOptions = configuration
                .GetSection(JwtOptions.SectionName)
                .Get<JwtOptions>()
                ?? throw new InvalidOperationException(
                    "JWT configuration is missing.");

            // The signing key is a secret and is not stored in appsettings.json.
            // Development: dotnet user-secrets set "Jwt:SecretKey" "<random 32+ chars>"
            // Production:  environment variable Jwt__SecretKey
            if (Encoding.UTF8.GetByteCount(jwtOptions.SecretKey) < 32)
                throw new InvalidOperationException(
                    "Jwt:SecretKey is missing or shorter than 32 bytes. " +
                    "Set it with 'dotnet user-secrets set \"Jwt:SecretKey\" \"<value>\"' " +
                    "or the Jwt__SecretKey environment variable.");

            if (jwtOptions.ExpirationMinutes <= 0 || jwtOptions.RefreshTokenExpirationDays <= 0)
                throw new InvalidOperationException(
                    "Jwt:ExpirationMinutes and Jwt:RefreshTokenExpirationDays must be positive.");

            services
                .AddAuthentication(
                    JwtBearerDefaults.AuthenticationScheme)
                .AddJwtBearer(options =>
                {
                    options.TokenValidationParameters =
                        new TokenValidationParameters
                        {
                            ValidateIssuer = true,
                            ValidateAudience = true,
                            ValidateLifetime = true,
                            ValidateIssuerSigningKey = true,

                            ValidIssuer = jwtOptions.Issuer,
                            ValidAudience = jwtOptions.Audience,

                            IssuerSigningKey =
                                new SymmetricSecurityKey(
                                    Encoding.UTF8.GetBytes(
                                        jwtOptions.SecretKey)),

                            ClockSkew = TimeSpan.Zero
                        };
                });

            services.AddAuthorization();

            services.AddScoped<IUnitOfWork>(
                sp => sp.GetRequiredService<AppDbContext>());


            return services;
        }
    }
}
