using ExpenseTracker.Application.Features.Ai.ParseExpense;
using ExpenseTracker.Application.Features.Authentication.Common;
using ExpenseTracker.Application.Features.Authentication.Login;
using ExpenseTracker.Application.Features.Authentication.Logout;
using ExpenseTracker.Application.Features.Authentication.Refresh;
using ExpenseTracker.Application.Features.Authentication.Register;
using ExpenseTracker.Application.Features.Balances.GetGroupBalances;
using ExpenseTracker.Application.Features.Expenses.CreateExpense;
using ExpenseTracker.Application.Features.Expenses.GetExpense;
using ExpenseTracker.Application.Features.Expenses.GetGroupExpenses;
using ExpenseTracker.Application.Features.Expenses.UpdateExpense;
using ExpenseTracker.Application.Features.Groups.AddMember;
using ExpenseTracker.Application.Features.Groups.CreateGroup;
using ExpenseTracker.Application.Features.Groups.GetGroup;
using ExpenseTracker.Application.Features.Groups.GetUserGroups;
using ExpenseTracker.Application.Features.Settlements.CreateSettlement;
using ExpenseTracker.Application.Features.Settlements.GetGroupSettlements;
using ExpenseTracker.Application.Features.Expenses.DeleteExpense;
using ExpenseTracker.Application.Features.Groups.RemoveMember;
using ExpenseTracker.Application.Features.Groups.RenameGroup;
using ExpenseTracker.Application.Features.Groups.DeleteGroup;
using ExpenseTracker.Application.Features.Settlements.DeleteSettlement;
using ExpenseTracker.Application.Features.PersonalExpenses;
using ExpenseTracker.Application.Features.Users.GetCurrentUser;
using ExpenseTracker.Application.Features.Users.LookupUser;
using Microsoft.Extensions.DependencyInjection;

namespace ExpenseTracker.Application
{
    public static class DependencyInjection
    {
        public static IServiceCollection AddApplication(
            this IServiceCollection services)
        {
            services.AddScoped<CreateGroupHandler>();
            services.AddScoped<AddMemberHandler>();
            services.AddScoped<GetGroupHandler>();
            services.AddScoped<GetUserGroupsHandler>();
            services.AddScoped<CreateExpenseHandler>();
            services.AddScoped<GetExpenseHandler>();
            services.AddScoped<GetGroupExpensesHandler>();
            services.AddScoped<GetGroupBalancesHandler>();
            services.AddScoped<CreateSettlementHandler>();
            services.AddScoped<GetGroupSettlementsHandler>();
            services.AddScoped<RegisterHandler>();
            services.AddScoped<LoginHandler>();
            services.AddScoped<AuthSessionIssuer>();
            services.AddScoped<RefreshTokenHandler>();
            services.AddScoped<LogoutHandler>();
            services.AddScoped<RemoveMemberHandler>();
            services.AddScoped<DeleteExpenseHandler>();
            services.AddScoped<GetCurrentUserHandler>();
            services.AddScoped<LookupUserHandler>();
            services.AddScoped<ParseExpenseHandler>();
            services.AddScoped<CreatePersonalExpenseHandler>();
            services.AddScoped<GetMyPersonalExpensesHandler>();
            services.AddScoped<UpdatePersonalExpenseHandler>();
            services.AddScoped<DeletePersonalExpenseHandler>();
            services.AddScoped<UpdateExpenseHandler>();
            services.AddScoped<GetPersonalSummaryHandler>();
            services.AddScoped<DeleteSettlementHandler>();
            services.AddScoped<RenameGroupHandler>();
            services.AddScoped<DeleteGroupHandler>();

            return services;
        }
    }
}
