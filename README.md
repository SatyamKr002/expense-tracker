# Expense Tracker

Split shared expenses with friends: create groups, log who paid for what, see who owes whom, and settle up with the fewest payments.

- **Backend:** ASP.NET Core (.NET 10) Web API, layered as Domain / Application / Infrastructure / Api, EF Core + SQL Server, JWT auth.
- **Frontend:** React 19 + Vite, mobile-style UI.

## Features

- Register / sign in (JWT, passwords hashed with ASP.NET Identity's hasher)
- Groups: create, add members by email, remove members, leave a group
- Expenses split **equally**, by **exact amounts**, by **percentage**, or by **shares** (e.g. a couple counts as 2 shares, a single person as 1). Amounts always add up to the cent.
- Per-group balances and a simplified "who pays whom" plan
- Settle up (validated against what is actually owed), delete expenses
- Activity feed across all groups
- Personal (non-shared) expenses with categories, notes and dates, saved to your account and visible on every device. Entries saved in the browser by older versions are uploaded automatically on the next sign-in.
- **AI quick add:** say or type "Spent 450 on pizza at Dominos yesterday" or "Bob paid 1200 for dinner, split with Carol". Amount, description, merchant, category, date, payer and people are filled in for you to check. Works in English, Hindi and Hinglish.

## Project layout

```
api/                               .NET solution (ExpenseTracker.slnx)
  ExpenseTracker.Domain/           Entities, business rules, split + balance calculators
  ExpenseTracker.Application/      Use cases (handlers), repository interfaces
  ExpenseTracker.Infrastructure/   EF Core, migrations, repositories, JWT, password hashing
  ExpenseTracker.Api/              Controllers, error handling, startup
  ExpenseTracker.Tests/            xUnit tests for domain rules and handlers
web/                               React + Vite app
```

## Running locally

### Prerequisites

- .NET 10 SDK
- SQL Server (Express/Developer/LocalDB is fine)
- Node.js 20+

### 1. Backend

```bash
cd api

# One-time: set the JWT signing key (stored outside the repo in your user profile)
dotnet user-secrets set "Jwt:SecretKey" "<any random string of 32+ characters>" --project ExpenseTracker.Api

# Optional: free AI for quick add (without it a built-in rule-based parser is used)
dotnet user-secrets set "Ai:ApiKey" "<your free Groq key>" --project ExpenseTracker.Api

# Optional: point to your SQL Server if it isn't the default local instance
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=...;Database=ExpenseTrackerDb;..." --project ExpenseTracker.Api

dotnet run --project ExpenseTracker.Api --launch-profile http
```

The API listens on `http://localhost:5049` and applies database migrations on startup.
Swagger UI (development only): `http://localhost:5049/swagger`.

### 2. Frontend

```bash
cd web
npm install
npm run dev
```

Open `http://localhost:5173`. To use a different API address, copy `.env.example` to `.env.local` and set `VITE_API_BASE_URL`.

### Tests

```bash
cd api && dotnet test ExpenseTracker.slnx
cd web && npm run lint && npm run build
```

## Configuration

| Setting | Where | Notes |
|---|---|---|
| `Jwt:SecretKey` | user-secrets / env `Jwt__SecretKey` | **Required**, 32+ bytes. Never commit it. |
| `ConnectionStrings:DefaultConnection` | appsettings / user-secrets / env | Defaults to local SQL Server with Windows auth. |
| `Jwt:ExpirationMinutes` | appsettings | Access token lifetime. Default 15. |
| `Jwt:RefreshTokenExpirationDays` | appsettings | Refresh token lifetime. Default 7. A user who is away longer must sign in again. |
| `RefreshCookie:SameSite` | appsettings / env `RefreshCookie__SameSite` | `Strict` (default) when web and API share a site, e.g. both on localhost or `app.example.com` + `api.example.com`. Use `None` when they are on different domains (e.g. Vercel + Render). |
| `RefreshCookie:Secure` | appsettings | HTTPS-only cookie. `true` by default, `false` in Development for plain HTTP. |
| `Cors:AllowedOrigins` | appsettings | Frontend origins allowed to call the API. |
| `Database:MigrateOnStartup` | appsettings | Set `false` if you run migrations separately. |
| `VITE_API_BASE_URL` | `web/.env.local` | Defaults to `http://localhost:5049/api`. |

## API overview

All endpoints except `/api/auth/*` require `Authorization: Bearer <token>`.

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | Returns `{ userId, name, email, accessToken }` and sets the refresh-token cookie |
| POST | `/api/auth/refresh` | Exchanges the refresh cookie for a new access token and a new cookie. Needs header `X-Requested-With` |
| POST | `/api/auth/logout` | Revokes the refresh token and clears the cookie. Needs header `X-Requested-With` |
| GET | `/api/users/me` | Current user |
| GET | `/api/users/lookup?email=` | Find a registered user by exact email |
| GET / POST | `/api/groups` | My groups / create a group |
| GET | `/api/groups/{groupId}` | Group with member names |
| POST | `/api/groups/{groupId}/members` | Add member (creator only) |
| DELETE | `/api/groups/{groupId}/members/{userId}` | Remove member (creator) or leave (self); must be settled up |
| GET / POST | `/api/groups/{groupId}/expenses` | List / add expense (`splitType`: `Equal`, `Exact`, `Percentage`, `Shares`; `value` is the amount, percent or number of shares) |
| GET / DELETE | `/api/expenses/{expenseId}` | Get / delete (payer or group creator) |
| GET | `/api/groups/{groupId}/balances` | Balances and simplified debts |
| GET / POST | `/api/groups/{groupId}/settlements` | List / record a payment |
| GET / POST | `/api/personal-expenses` | Your personal expenses (newest first) / add one: `{ description, amount, category, notes?, date? }` |
| DELETE | `/api/personal-expenses/{id}` | Delete one of your own (anyone else's answers 404) |

Example requests: [`ExpenseTracker.Api/ExpenseTracker.Api.http`](api/ExpenseTracker.Api/ExpenseTracker.Api.http).

## Authentication

- **Access token:** a JWT valid for 15 minutes. The web app keeps it in localStorage and sends it as `Authorization: Bearer`. It cannot be revoked, which is why it is short-lived.
- **Refresh token:** 64 random bytes in an `HttpOnly` cookie limited to `/api/auth`, so JavaScript can't read it. The database stores only its SHA-256 hash.
- **Silent refresh:** when a request gets 401, the web app calls `/api/auth/refresh` once and repeats the request. Parallel requests share one refresh, and a Web Lock stops two tabs from refreshing at the same time.
- **Rotation:** every refresh revokes the old token and issues a new one.
- **Reuse detection:** if an already-revoked token is presented, it was probably stolen. All of that user's sessions are revoked.
- **Sign out:** revokes the refresh token on the server.
- **CSRF:** `/refresh` and `/logout` require an `X-Requested-With` header. Browsers only send custom headers cross-origin after a CORS preflight, which fails for origins not in `Cors:AllowedOrigins`.

## AI quick add

**Pipeline:**
1. **Speech to text:** the browser's Web Speech API. It is free and needs no key. It works in Chrome, Edge and Safari; Firefox users can type instead.
2. **Text to fields:** `POST /api/ai/parse-expense` asks a chat model for strict JSON. The prompt includes today's date, the category list and the group's member names. The user's text is passed as data, never as instructions.
3. **Validation:** the server checks everything the model returns. Amounts must be positive with 2 decimals. Categories must be from the list. Dates must be in the past year and not in the future. Names are matched to real group members, and unknown names are dropped.
4. **Review:** the form is filled, and the user checks and saves it. The AI never saves anything itself.

**Fallback:** if no AI is configured, or the provider is down, slow (over 10 s) or rate-limited, a rule-based parser fills the form instead. The response's `source` field says `ai` or `rules`.

**Rate limit:** each user gets 15 AI requests per minute (`Ai:RequestsPerMinute`) so one person can't use up the free quota.

**Free providers.** Any OpenAI-compatible API works; set `Ai:BaseUrl`, `Ai:Model` and `Ai:ApiKey`:

| Provider | `Ai:BaseUrl` | `Ai:Model` | Key |
|---|---|---|---|
| Groq (default) | `https://api.groq.com/openai/v1` | `llama-3.3-70b-versatile` | Free at console.groq.com |
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.0-flash` | Free at aistudio.google.com |
| Ollama (local, offline) | `http://localhost:11434/v1` | `llama3.2` | None |

In production, set the key with the `Ai__ApiKey` environment variable.

## Business rules

- Money has at most 2 decimal places; split shares always sum exactly to the expense amount (leftover paise/cents go to the first participants).
- A settlement is allowed when the payer currently owes money in the group, the receiver is currently owed, and the amount does not exceed either balance.
- Members can only leave or be removed when their balance in the group is zero. The group creator cannot be removed.
