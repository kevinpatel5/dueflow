# DueFlow

**A real-time team task board that puts the most urgent work first.**

[![CI](https://github.com/kevinpatel5/dueflow/actions/workflows/ci.yml/badge.svg)](https://github.com/kevinpatel5/dueflow/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

![DueFlow board showing tasks in To do, In progress and Done columns](docs/board.png)

## Overview

Team work gets messy when deadlines, priorities and ownership live in different places. DueFlow puts them on one shared board: create tasks, assign teammates, set due dates and see changes as they happen.

## Features

- **Shared boards:** invite teammates who have an account by email and assign tasks to them.
- **Live sync:** changes appear for every board member without a refresh.
- **Urgency ordering:** each column is sorted by due date, then priority.
- **Quick add:** type `Fix login tomorrow !high #backend` to set the date, priority and tag.
- **Drag and drop**, with a status menu for touch and keyboard users.
- **Conflict protection:** saving an outdated task is rejected instead of overwriting a teammate's change.
- **Also included:** board stats, activity log, search, "assigned to me" filter, dark mode and a mobile layout.

## Tech stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, CSS |
| Backend | Node.js, Express 5, Zod |
| Real-time | Socket.IO |
| Database | MongoDB, Mongoose |
| Authentication | JWT in an HTTP-only cookie, bcrypt |
| Testing and delivery | Node.js test runner, Supertest, GitHub Actions, Docker |

## Architecture

```mermaid
flowchart LR
    C[React client] -->|REST API| S[Express server]
    C <-->|Socket.IO| S
    S -->|Mongoose| DB[(MongoDB)]
```

In production, one server serves both the API and the built React app, so no CORS setup is needed.

## Engineering decisions

| Problem | Solution |
|---|---|
| Two people edit the same task | Each task has a `version`. A stale write gets `409 Conflict`. |
| Two tasks are created at once | Task numbers come from an atomic `$inc` on the board. |
| Due dates shift across time zones | Dates are stored as calendar days (`YYYY-MM-DD`). |
| Injected scripts try to read the token | The JWT is in an `HttpOnly`, `SameSite=Strict` cookie. |
| Updates could leak between teams | Sockets are authenticated and join only boards the user belongs to. |
| Clients try to set protected fields | Strict schemas reject unknown keys. |

## Getting started

### Prerequisites

- Node.js 20.19 or later
- MongoDB, installed locally or a free MongoDB Atlas database
- Or only Docker, if you use the Docker option

### Run locally

1. Clone and install:

   ```bash
   git clone https://github.com/kevinpatel5/dueflow.git
   cd dueflow
   npm install
   ```

2. Create your environment file:

   ```bash
   cp .env.example .env
   ```

3. Generate a secret:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

4. In `.env`, paste the secret after `JWT_SECRET=`. If you use Atlas, also replace the `MONGO_URI` value with your connection string.

5. Start the backend and frontend in **two separate terminals**:

   ```bash
   npm run dev -w server
   ```

   ```bash
   npm run dev -w client
   ```

6. Open http://localhost:5173.

### Run with Docker

macOS, Linux or Git Bash:

```bash
JWT_SECRET=$(openssl rand -hex 32) docker compose up --build
```

Windows PowerShell:

```powershell
$env:JWT_SECRET = node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
docker compose up --build
```

The PowerShell version also needs Node.js to generate the secret. Then open http://localhost:5000.

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `MONGO_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Secret of at least 32 characters for signing tokens |
| `PORT` | No | Backend port, default `5000`. The local dev proxy expects `5000`. |
| `TRUST_PROXY` | No | Set to `1` behind a single reverse proxy |

Never commit your `.env` file.

## Testing

```bash
npm test
```

Nine integration tests run against a temporary in-memory MongoDB, which is downloaded on the first run. They cover authentication, access control, validation, concurrent task creation, edit conflicts, stats and socket isolation.

## API

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create an account |
| POST | `/api/auth/login` | Sign in |
| POST | `/api/auth/logout` | Sign out |
| GET | `/api/auth/me` | Get the current user |
| GET, POST | `/api/boards` | List or create boards |
| GET | `/api/boards/:boardId` | Get members, tasks and activity |
| POST | `/api/boards/:boardId/members` | Add a member (owner only) |
| POST | `/api/boards/:boardId/tasks` | Create a task |
| PATCH, DELETE | `/api/boards/:boardId/tasks/:taskId` | Update or delete a task |
| GET | `/api/boards/:boardId/stats?today=YYYY-MM-DD` | Get board statistics |

## Deployment

Deploy the `Dockerfile` to a container host such as Render, with a MongoDB Atlas database. Set `MONGO_URI`, `JWT_SECRET` and `TRUST_PROXY=1`, and serve the app over HTTPS.

## Limitations

- A board holds up to 500 tasks.
- Boards cannot be renamed or deleted, and members cannot be removed.
- Signing out clears the cookie but does not revoke an already issued token.
- Running several server instances would need the Socket.IO Redis adapter.

## Roadmap

- Password reset
- Email deadline reminders
- Task comments
- Board management and member roles

## Author

**Kevinkumar Patel** ([@kevinpatel5](https://github.com/kevinpatel5))

## License

[MIT](LICENSE)
