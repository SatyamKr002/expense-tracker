# Expense Tracker

Split shared expenses with friends: create groups, log who paid for what, see who owes whom, and settle up with the fewest payments.

- **Backend:** ASP.NET Core (.NET 10) Web API, layered as Domain / Application / Infrastructure / Api, EF Core + SQL Server, JWT auth.
- **Frontend:** React 19 + Vite, mobile-style UI.

## Features

- Register / sign in (JWT, passwords hashed with ASP.NET Identity's hasher)
- Groups: create, add members by email, remove members, leave a group
- Expenses split **equally**, by **exact amounts**, or by **percentage** (amounts always add up to the cent)
- Per-group balances and a simplified "who pays whom" plan
- Settle up (validated against what is actually owed), delete expenses
- Activity feed across all groups
- Personal (non-shared) expenses, stored in the browser

## Project layout

```
ExpenseTracker/                    .NET solution (ExpenseTracker.slnx)
  ExpenseTracker.Domain/           Entities, business rules, split + balance calculators
  ExpenseTracker.Application/      Use cases (handlers), repository interfaces
  ExpenseTracker.Infrastructure/   EF Core, migrations, repositories, JWT, password hashing
  ExpenseTracker.Api/              Controllers, error handling, startup
  ExpenseTracker.Tests/            xUnit tests for domain rules and handlers
frontend/                          React + Vite app
```

## Running locally

### Prerequisites

- .NET 10 SDK
- SQL Server (Express/Developer/LocalDB is fine)
- Node.js 20+

### 1. Backend

```bash
cd ExpenseTracker

# One-time: set the JWT signing key (stored outside the repo in your user profile)
dotnet user-secrets set "Jwt:SecretKey" "<any random string of 32+ characters>" --project ExpenseTracker.Api

# Optional: point to your SQL Server if it isn't the default local instance
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=...;Database=ExpenseTrackerDb;..." --project ExpenseTracker.Api

dotnet run --project ExpenseTracker.Api --launch-profile http
```

The API listens on `http://localhost:5049` and applies database migrations on startup.
Swagger UI (development only): `http://localhost:5049/swagger`.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. To use a different API address, copy `.env.example` to `.env.local` and set `VITE_API_BASE_URL`.

### Tests

```bash
cd ExpenseTracker && dotnet test ExpenseTracker.slnx
cd frontend && npm run lint && npm run build
```

## Configuration

| Setting | Where | Notes |
|---|---|---|
| `Jwt:SecretKey` | user-secrets / env `Jwt__SecretKey` | **Required**, 32+ bytes. Never commit it. |
| `ConnectionStrings:DefaultConnection` | appsettings / user-secrets / env | Defaults to local SQL Server with Windows auth. |
| `Jwt:ExpirationMinutes` | appsettings | Default 1440 (1 day). The app signs out when a token expires. |
| `Cors:AllowedOrigins` | appsettings | Frontend origins allowed to call the API. |
| `Database:MigrateOnStartup` | appsettings | Set `false` if you run migrations separately. |
| `VITE_API_BASE_URL` | `frontend/.env.local` | Defaults to `http://localhost:5049/api`. |

## API overview

All endpoints except `/api/auth/*` require `Authorization: Bearer <token>`.

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | Returns `{ userId, name, email, accessToken }` |
| GET | `/api/users/me` | Current user |
| GET | `/api/users/lookup?email=` | Find a registered user by exact email |
| GET / POST | `/api/groups` | My groups / create a group |
| GET | `/api/groups/{groupId}` | Group with member names |
| POST | `/api/groups/{groupId}/members` | Add member (creator only) |
| DELETE | `/api/groups/{groupId}/members/{userId}` | Remove member (creator) or leave (self); must be settled up |
| GET / POST | `/api/groups/{groupId}/expenses` | List / add expense (`splitType`: `Equal`, `Exact`, `Percentage`) |
| GET / DELETE | `/api/expenses/{expenseId}` | Get / delete (payer or group creator) |
| GET | `/api/groups/{groupId}/balances` | Balances and simplified debts |
| GET / POST | `/api/groups/{groupId}/settlements` | List / record a payment |

Example requests: [`ExpenseTracker.Api/ExpenseTracker.Api.http`](ExpenseTracker/ExpenseTracker.Api/ExpenseTracker.Api.http).

## Business rules

- Money has at most 2 decimal places; split shares always sum exactly to the expense amount (leftover paise/cents go to the first participants).
- A settlement is allowed when the payer currently owes money in the group, the receiver is currently owed, and the amount does not exceed either balance.
- Members can only leave or be removed when their balance in the group is zero. The group creator cannot be removed.
