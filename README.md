# DueFlow

**A real-time team task board that puts the most urgent work first.**

![DueFlow board](docs/board.png)

## Features

- **Shared boards:** invite teammates by email and assign tasks to them.
- **Live sync:** changes appear for every board member without a refresh.
- **Urgency ordering:** each column is sorted by due date, then priority.
- **Quick add:** `Fix login tomorrow !high #backend` sets the date, priority and tag.
- **Drag and drop**, with a status menu for touch and keyboard users.
- **No silent overwrites:** editing an outdated task is rejected.
- Stats, activity log, search, "assigned to me" filter, dark mode and mobile layout.

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React, Vite, Socket.IO client, plain CSS |
| Backend | Node.js, Express 5, Socket.IO, Zod |
| Database | MongoDB with Mongoose |
| Auth | JWT in an httpOnly cookie, bcrypt |
| Testing and delivery | node:test, Supertest, GitHub Actions, Docker |

## Architecture

```mermaid
flowchart LR
  B[React app] -- REST --> S[Express server]
  B <-- Socket.IO --> S
  S --> M[(MongoDB)]
```

One server serves both the API and the built React app, so there is no CORS setup and the session cookie stays same-origin.

## Engineering decisions

| Problem | Solution |
|---|---|
| Two people edit the same task | Each task has a `version`. A stale write gets `409 Conflict`. |
| Two tasks created at the same moment | Task numbers come from an atomic `$inc` on the board. |
| Due dates shifting across time zones | Stored as calendar days (`YYYY-MM-DD`), compared with the user's local date. |
| Token theft through injected scripts | The JWT is in an `httpOnly`, `SameSite=Strict` cookie. |
| Live updates leaking between teams | Sockets are authenticated and join only their own board's room. |
| Clients setting protected fields | Strict schemas reject unknown keys. |

## Quick start

### Docker

```bash
JWT_SECRET=$(openssl rand -hex 32) docker compose up --build
```

Open http://localhost:5000.

### Local development

You need Node.js 20.19 or later and MongoDB.

```bash
git clone https://github.com/<your-username>/dueflow.git
cd dueflow
npm install
cp .env.example .env   # set JWT_SECRET
npm run dev
```

Open http://localhost:5173.

## Tests

```bash
npm test
```

Nine integration tests run against a real in-memory MongoDB (downloaded on first run). They cover authentication, access control, validation, concurrent creates, edit conflicts, stats and socket isolation.

## API

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/auth/register`, `/login`, `/logout` | Sessions |
| GET | `/api/auth/me` | Current user |
| GET, POST | `/api/boards` | List or create boards |
| GET | `/api/boards/:boardId` | Members, tasks and activity |
| POST | `/api/boards/:boardId/members` | Add a member (owner only) |
| POST | `/api/boards/:boardId/tasks` | Create a task |
| PATCH, DELETE | `/api/boards/:boardId/tasks/:taskId` | Update or delete a task |
| GET | `/api/boards/:boardId/stats?today=YYYY-MM-DD` | Board statistics |

## Deployment

Deploy the Dockerfile to any container host (for example Render) with a MongoDB Atlas database. Set `MONGO_URI`, `JWT_SECRET` and `TRUST_PROXY=1` (for a single reverse proxy), and serve over HTTPS.

## Limitations and roadmap

- A board holds up to 500 tasks.
- Members cannot yet be removed, and boards cannot be renamed or deleted.
- Signing out clears the cookie but does not revoke an already issued token.
- Running several server instances would need the Socket.IO Redis adapter.
- Planned: password reset, email reminders, comments.

## License

MIT
