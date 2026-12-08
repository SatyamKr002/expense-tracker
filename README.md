<div align="center">

# 💸 Expense Tracker

**Split trip, flat and dinner costs with friends: say it, split it, settle it.**

Speak or type an expense in plain English or Hinglish and an AI fills in the form. Split it four ways, and see the fewest payments that settle the group.

[![CI](https://github.com/SatyamKr002/expense-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/SatyamKr002/expense-tracker/actions/workflows/ci.yml)
![.NET 10](https://img.shields.io/badge/.NET-10-512BD4?logo=dotnet&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![SQL Server](https://img.shields.io/badge/SQL%20Server-EF%20Core-CC2927?logo=microsoftsqlserver&logoColor=white)
![AI](https://img.shields.io/badge/AI-Groq%20%7C%20Gemini%20%7C%20Ollama-F55036)

<img src="docs/screenshots/ai-quick-add.gif" alt="Typing 'Rohan paid 2400 for scuba diving yesterday, split with me and Priya' and the AI filling the expense form" width="300" />

<sub>"Rohan paid 2400 for scuba diving yesterday, split with me and Priya" → amount, payer and the three people filled in.</sub>

</div>

---

## ✨ Highlights

- 🎙️ **AI quick add:** say or type an expense in plain English or Hinglish, e.g. *"kal 500 ka petrol"*. An LLM fills in amount, description, merchant, category, date, payer and who shares it. If the AI is down, a rule-based parser fills the form instead.
- ➗ **Four ways to split:** equal, exact amounts, percentage, or shares (a couple = 2 shares). Splits always add up to the exact total, to the paisa.
- 🤝 **Fewest payments to settle:** net balances plus greedy matching settle a group of N people in at most N−1 transfers.
- 👤 **Personal budget:** your own expenses with categories, notes and dates, synced to your account on every device.
- 🔐 **Secure sessions:** 15-minute JWT access tokens with rotating refresh tokens in HttpOnly cookies. Reusing a stolen token signs the user out everywhere.
- 🧱 **Clean Architecture:** Domain → Application → Infrastructure → API, with the business rules free of framework code.

## 📸 Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/groups.png" width="230" alt="Groups list" /><br /><sub><b>Your groups</b> and what you're owed</sub></td>
    <td align="center"><img src="docs/screenshots/group-expenses.png" width="230" alt="Group expenses" /><br /><sub><b>Group expenses</b> with your share of each</sub></td>
    <td align="center"><img src="docs/screenshots/settle-plan.png" width="230" alt="Settle plan" /><br /><sub><b>Settle plan:</b> 3 payments settle 4 people</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/shares-split.png" width="230" alt="Shares split" /><br /><sub><b>Shares split</b> with a live preview</sub></td>
    <td align="center"><img src="docs/screenshots/ai-quick-add.png" width="230" alt="AI filled form" /><br /><sub><b>AI quick add</b> resolves names to members</sub></td>
    <td align="center"><img src="docs/screenshots/personal.png" width="230" alt="Personal expenses" /><br /><sub><b>Personal budget</b> by category</sub></td>
  </tr>
</table>

## 🏗️ Architecture

```mermaid
flowchart LR
    subgraph Browser["🌐 Browser · React 19 + Vite"]
        UI["UI + Context state"]
        Speech["Web Speech API<br/>(speech → text)"]
    end

    subgraph API["⚙️ ASP.NET Core · .NET 10"]
        direction TB
        Ctl["Api<br/>controllers · auth · rate limit"]
        App["Application<br/>use-case handlers"]
        Dom["Domain<br/>entities · split + balance rules"]
        Inf["Infrastructure<br/>EF Core · JWT · AI client"]
        Ctl --> App --> Dom
        Inf -. implements interfaces of .-> App
    end

    DB[("SQL Server")]
    LLM["🤖 LLM<br/>Groq / Gemini / Ollama"]

    Speech --> UI
    UI -- "JSON + JWT" --> Ctl
    Inf --> DB
    Inf -- "OpenAI-compatible API" --> LLM
```

The **Domain** layer has no framework code: splits, balances and debt simplification are plain C#. **Application** holds one handler per use case and defines the interfaces (repositories, token provider, AI parser) that **Infrastructure** implements. The **Api** layer stays thin.

## 🧠 How it works

<details open>
<summary><b>AI quick add</b></summary>

```mermaid
sequenceDiagram
    actor U as User
    participant W as Web app
    participant A as API
    participant L as LLM (Groq)
    U->>W: 🎙️ "Rohan paid 2400 for scuba diving yesterday, split with me and Priya"
    W->>W: Web Speech API → text
    W->>A: POST /api/ai/parse-expense { text, groupId, today }
    A->>L: prompt (today's date, categories, member names) + text
    L-->>A: JSON { amount, description, paidBy, splitWith, date, ... }
    A->>A: validate amount, date, category, match names to members
    Note over A: provider down or slow → rule-based parser
    A-->>W: fields + source: "ai" | "rules"
    W-->>U: form filled, user reviews and saves
```

- The model only **fills the form**. Nothing is saved until the user presses Save.
- Every field from the model is checked on the server. Amounts must be positive with 2 decimals, categories must come from the list, dates can't be in the future, and names that aren't group members are dropped.
- The user's text is passed to the model as data, never as instructions.
- Each user gets 15 AI requests a minute, so no one can use up the free quota.
- One OpenAI-compatible client works with Groq, Google Gemini, or a local Ollama model.

</details>

<details>
<summary><b>Debt simplification</b></summary>

1. Work out each member's **net balance**: what they paid minus their share of everything.
2. Repeatedly match the person who **owes the most** with the person who is **owed the most**, and record a payment of the smaller of the two amounts.
3. Every payment brings at least one person to zero, so **N people need at most N−1 payments**. Without simplification, every pair of people could end up owing each other, which is up to N(N−1)/2 debts.

In the screenshot above, four friends with four shared expenses settle with **three payments**, all to the person who booked the villa.

</details>

<details>
<summary><b>Splitting money exactly</b></summary>

| Split | Example: ₹1,000 | Rounding |
|---|---|---|
| Equal | 3 people → 333.34 / 333.33 / 333.33 | leftover paise go to the first participants |
| Exact | 600 / 250 / 150 | must add up to the total |
| Percentage | 50% / 30% / 20% | last participant absorbs the rounding |
| Shares | 2 : 1 : 1 → 500 / 250 / 250 | largest remainder: spare paise go to the largest fractions |

The web app's preview uses the same formulas as the server, so what you see is what gets saved.

</details>

<details>
<summary><b>Sessions and security</b></summary>

- **Access token:** a JWT valid for 15 minutes, sent as `Authorization: Bearer`. It can't be revoked, which is why it is short-lived.
- **Refresh token:** 64 random bytes in an `HttpOnly` cookie that only `/api/auth` receives, so JavaScript can't read it. The database stores only its SHA-256 hash.
- **Silent refresh:** when a request gets 401, the web app refreshes once and repeats the request. Parallel requests share one refresh, and a Web Lock stops two tabs from refreshing at the same time.
- **Rotation and reuse detection:** every refresh replaces the token. If an already-used token comes back, it was probably stolen, so all of that user's sessions are revoked.
- **CSRF:** `/refresh` and `/logout` require an `X-Requested-With` header. Browsers only send custom headers cross-origin after a CORS preflight, which fails for unknown origins.
- **Passwords:** hashed with ASP.NET Core Identity's hasher.

</details>

## 🛠️ Tech stack

| Layer | Tech |
|---|---|
| Frontend | React 19, Vite, Context API, Web Speech API, lucide-react |
| Backend | ASP.NET Core (.NET 10), Clean Architecture, built-in rate limiting, ProblemDetails errors |
| Data | SQL Server, Entity Framework Core 10 (code-first migrations) |
| Auth | JWT bearer tokens, rotating refresh tokens, ASP.NET Core Identity password hasher |
| AI | Any OpenAI-compatible API: Groq (`openai/gpt-oss-120b`), Google Gemini, or Ollama |
| Quality | xUnit, oxlint, GitHub Actions CI |

## 🚀 Getting started

**Prerequisites:** .NET 10 SDK, SQL Server (Express, Developer or LocalDB), Node.js 20+.

### 1. API

```bash
cd api

# One-time: JWT signing key (stored outside the repo, in your user profile)
dotnet user-secrets set "Jwt:SecretKey" "<any random string of 32+ characters>" --project ExpenseTracker.Api

# Optional: free AI for quick add (without it the rule-based parser is used)
dotnet user-secrets set "Ai:ApiKey" "<your free Groq key>" --project ExpenseTracker.Api

# Optional: if your SQL Server isn't the default local instance
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=...;Database=ExpenseTrackerDb;..." --project ExpenseTracker.Api

dotnet run --project ExpenseTracker.Api --launch-profile http
```

The API runs on `http://localhost:5049` and creates or updates the database on startup. Swagger UI is at `http://localhost:5049/swagger` (development only).

### 2. Web app

```bash
cd web
npm install
npm run dev
```

Open `http://localhost:5173`. To point to another API, copy `.env.example` to `.env.local` and set `VITE_API_BASE_URL`.

### Checks

```bash
cd api && dotnet test ExpenseTracker.slnx
cd web && npm run lint && npm run build
```

## 📁 Project layout

```
api/                               .NET solution (ExpenseTracker.slnx)
  ExpenseTracker.Domain/           Entities, business rules, split + balance calculators
  ExpenseTracker.Application/      Use cases (handlers), repository and service interfaces
  ExpenseTracker.Infrastructure/   EF Core, migrations, repositories, JWT, AI client
  ExpenseTracker.Api/              Controllers, error handling, rate limiting, startup
  ExpenseTracker.Tests/            xUnit tests
web/                               React + Vite app
docs/screenshots/                  Images used in this README
```

## 📚 Reference

<details>
<summary><b>Configuration</b></summary>

| Setting | Where | Notes |
|---|---|---|
| `Jwt:SecretKey` | user-secrets / env `Jwt__SecretKey` | **Required**, 32+ bytes. Never commit it. |
| `ConnectionStrings:DefaultConnection` | appsettings / user-secrets / env | Defaults to local SQL Server with Windows auth. |
| `Jwt:ExpirationMinutes` | appsettings | Access token lifetime. Default 15. |
| `Jwt:RefreshTokenExpirationDays` | appsettings | Refresh token lifetime. Default 7. |
| `RefreshCookie:SameSite` | appsettings / env `RefreshCookie__SameSite` | `Strict` (default) when web and API share a site. `None` when they are on different domains (e.g. Vercel + Render). |
| `RefreshCookie:Secure` | appsettings | HTTPS-only cookie. `true` by default, `false` in Development. |
| `Cors:AllowedOrigins` | appsettings | Web origins allowed to call the API. |
| `Database:MigrateOnStartup` | appsettings | `false` if you run migrations separately. |
| `Ai:BaseUrl`, `Ai:Model` | appsettings / env | Any OpenAI-compatible API, see below. |
| `Ai:ApiKey` | user-secrets / env `Ai__ApiKey` | Optional. Without it the rule-based parser is used. |
| `Ai:RequestsPerMinute` | appsettings | Per-user AI limit. Default 15. |
| `VITE_API_BASE_URL` | `web/.env.local` | Defaults to `http://localhost:5049/api`. |

**Free AI providers:**

| Provider | `Ai:BaseUrl` | `Ai:Model` | Key |
|---|---|---|---|
| Groq (default) | `https://api.groq.com/openai/v1` | `openai/gpt-oss-120b` | Free at console.groq.com |
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.0-flash` | Free at aistudio.google.com |
| Ollama (local, offline) | `http://localhost:11434/v1` | `llama3.2` | None |

Providers retire models from time to time. If quick add says "Filled by the basic parser", the API log shows the provider's error, e.g. `model_not_found`. Change `Ai:Model` to fix it.

</details>

<details>
<summary><b>API endpoints</b></summary>

All endpoints except `/api/auth/*` need `Authorization: Bearer <token>`.

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | Returns `{ userId, name, email, accessToken }` and sets the refresh-token cookie |
| POST | `/api/auth/refresh` | New access token and cookie (needs header `X-Requested-With`) |
| POST | `/api/auth/logout` | Revokes the refresh token, clears the cookie (needs header `X-Requested-With`) |
| GET | `/api/users/me` | Current user |
| GET | `/api/users/lookup?email=` | Find a registered user by exact email |
| GET / POST | `/api/groups` | My groups / create a group |
| GET | `/api/groups/{groupId}` | Group with member names |
| POST | `/api/groups/{groupId}/members` | Add a member (creator only) |
| DELETE | `/api/groups/{groupId}/members/{userId}` | Remove a member (creator) or leave (self); balance must be zero |
| GET / POST | `/api/groups/{groupId}/expenses` | List / add (`splitType`: `Equal`, `Exact`, `Percentage`, `Shares`; `value` = amount, percent or shares) |
| GET / DELETE | `/api/expenses/{expenseId}` | Get / delete (payer or group creator) |
| GET | `/api/groups/{groupId}/balances` | Balances and the settle plan |
| GET / POST | `/api/groups/{groupId}/settlements` | List / record a payment |
| GET / POST | `/api/personal-expenses` | My personal expenses / add one `{ description, amount, category, notes?, date? }` |
| DELETE | `/api/personal-expenses/{id}` | Delete one of your own (anyone else's answers 404) |
| POST | `/api/ai/parse-expense` | `{ text, groupId?, today? }` → form fields and `source: "ai" \| "rules"` |

Example requests: [`ExpenseTracker.Api.http`](api/ExpenseTracker.Api/ExpenseTracker.Api.http).

</details>

<details>
<summary><b>Business rules</b></summary>

- Money has at most 2 decimal places, and splits always add up exactly to the expense amount.
- A settlement is allowed only when the payer owes money in the group, the receiver is owed money, and the amount is no more than either balance.
- Members can leave or be removed only when their balance in the group is zero. The group creator can't be removed.
- Only the person who paid, or the group creator, can delete an expense.
- Personal expenses are visible only to their owner.

</details>
