<div align="center">

<img src="docs/logo.svg" alt="" width="72" />

# Expense Tracker

**Split trip, flat and dinner costs with friends: say it, split it, settle it.**

[![CI](https://github.com/SatyamKr002/expense-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/SatyamKr002/expense-tracker/actions/workflows/ci.yml)
![.NET 10](https://img.shields.io/badge/.NET-10-512BD4?logo=dotnet&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![SQL Server](https://img.shields.io/badge/SQL%20Server-EF%20Core-CC2927?logo=microsoftsqlserver&logoColor=white)

<img src="docs/screenshots/ai-quick-add.gif" alt="Typing an expense in plain English and the AI filling the form" width="300" />

<sub>Type or say <i>"Rohan paid 2400 for scuba diving yesterday, split with me and Priya"</i> and the form fills itself.</sub>

</div>

## ✨ Features

**In the app**

- 🎙️ **AI quick add:** speak or type an expense in English or Hinglish (*"kal 500 ka petrol"*). The AI fills the form, and you check it before saving. If the AI is unavailable, a built-in rule-based parser fills it instead.
- 👥 **Groups:** create groups for trips, flats or dinners and add friends by email.
- ➗ **Four ways to split:** equal, exact amounts, percentage or shares. Splits always add up to the exact total, to the paisa.
- 🤝 **Settle with fewer payments:** the app works out the smallest number of payments that clears everyone's balance, and records settlements.
- 📊 **Balances and activity:** see who owes whom in every group, plus a timeline of expenses and payments.
- 👤 **Personal budget:** track your own spending by category, date and notes, saved to your account on every device.
- 🌗 **Light and dark themes**, a currency picker and a mobile-first layout.

**Under the hood**

- 🧱 **Clean Architecture:** Domain, Application, Infrastructure and API layers. Business rules are plain C# with no framework code.
- 🔐 **JWT authentication** with short-lived access tokens and rotating refresh tokens, so users stay signed in securely.
- 🗄️ **Entity Framework Core** with code-first migrations on SQL Server.
- 🤖 **Provider-agnostic AI client:** works with any OpenAI-compatible API (Groq, Gemini or a local Ollama model), and every AI result is validated on the server.
- 🚦 **Rate limiting** on the API and consistent error responses (ProblemDetails).
- ⚙️ **GitHub Actions CI** builds and checks the backend and frontend on every pull request and every push to main.

## 📸 Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/groups.png" width="230" alt="Groups list with overall balance" /><br /><sub><b>Your groups</b></sub></td>
    <td align="center"><img src="docs/screenshots/group-expenses.png" width="230" alt="Group expenses list" /><br /><sub><b>Group expenses</b></sub></td>
    <td align="center"><img src="docs/screenshots/shares-split.png" width="230" alt="Adding an expense split by shares" /><br /><sub><b>Split by shares</b></sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/settle-plan.png" width="230" alt="Settle plan and recorded payments" /><br /><sub><b>Settle plan and payments</b></sub></td>
    <td align="center"><img src="docs/screenshots/payment-undo.png" width="230" alt="Payment recorded with an Undo button" /><br /><sub><b>Undo a payment</b></sub></td>
    <td align="center"><img src="docs/screenshots/balances.png" width="230" alt="Balances across all groups" /><br /><sub><b>Balances</b></sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/personal.png" width="230" alt="Monthly spending with a six-month chart" /><br /><sub><b>Monthly spending</b></sub></td>
    <td align="center"><img src="docs/screenshots/personal-history.png" width="230" alt="Personal expenses with search and category filters" /><br /><sub><b>Search and filter</b></sub></td>
    <td align="center"><img src="docs/screenshots/dark-group-menu.png" width="230" alt="Dark mode with the rename and delete group menu" /><br /><sub><b>Dark mode, group options</b></sub></td>
  </tr>
</table>

## 🛠️ Tech stack

| | |
|---|---|
| **Frontend** | React 19, Vite, Web Speech API |
| **Backend** | ASP.NET Core (.NET 10), Clean Architecture |
| **Database** | SQL Server, Entity Framework Core |
| **Auth** | JWT with refresh tokens |
| **AI** | Free OpenAI-compatible models (Groq, Gemini or a local Ollama model), with a rule-based fallback |

## 🏗️ Architecture

```mermaid
flowchart LR
    Web["🌐 React app"] --> Api["⚙️ ASP.NET Core API"]
    Api --> DB[("SQL Server")]
    Api --> AI["🤖 AI model"]
```

The backend follows Clean Architecture: **Domain** (business rules) → **Application** (use cases) → **Infrastructure** (database, auth, AI) → **API** (controllers).

## 🚀 Run it locally

**You need:** .NET 10 SDK, SQL Server (Express or LocalDB) and Node.js 20+.

**1. API**

```bash
cd api
dotnet user-secrets set "Jwt:SecretKey" "<a random string of 32+ characters>" --project ExpenseTracker.Api
dotnet user-secrets set "Ai:ApiKey" "<your own free Groq API key>" --project ExpenseTracker.Api   # optional
dotnet run --project ExpenseTracker.Api --launch-profile http
```

Secrets are kept in your user profile with `user-secrets`, never in the repo. Without an AI key, quick add uses the built-in rule-based parser.

**2. Web app**

```bash
cd web
npm install
npm run dev
```

Open http://localhost:5173 and create an account.

## 📁 Project structure

```
api/    .NET backend (Domain, Application, Infrastructure, Api, Tests)
web/    React frontend
docs/   Screenshots
```
