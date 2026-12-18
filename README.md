# GetFly Task App 

GetFly Tasks is a private, multi-user task management app built for the GetFly Technologies React internship assignment. Each person signs in to a separate account and manages only their own tasks.

## Features

- Register, sign in, and sign out.
- Create, list, view by ID, edit, delete, complete, and reopen tasks.
- Set a title, description, priority, and optional due date and time.
- Search task titles and descriptions; filter by status and priority.
- View pending, completed, overdue, and upcoming task counts. Upcoming means due within the next seven days.
- Update profile name and email; change the account password.
- Use a responsive dashboard with a sidebar, task cards, and overview statistics.

## Technology

- React 18 and Vite
- Node.js and Express
- MongoDB Atlas and Mongoose
- bcryptjs password hashing
- JWT authentication in an HTTP-only cookie

## Architecture

The `client/` app serves the React UI and calls the JSON API at `http://127.0.0.1:4000/api` by default. The `server/` app serves the Express API on port 4000, connects to MongoDB through Mongoose, and sets the authentication cookie. In local development, Vite uses `http://127.0.0.1:5173`; Express allows that exact origin with credentials.

```text
getfly-todo-app/
├── client/
│   ├── .env.example
│   ├── index.html
│   ├── src/
│   │   ├── api.js                 Credentialed API client
│   │   ├── App.jsx                Auth, dashboard, task and profile UI
│   │   └── styles.css             Responsive application styles
│   └── vite.config.js
├── server/
│   ├── .env.example
│   ├── scripts/
│   │   ├── integration-check.js   Atlas-backed functional/privacy checks
│   │   └── smoke-check.js          API checks that do not require Atlas
│   └── src/
│       ├── app.js                 Express middleware and routes
│       ├── index.js               Startup, DNS setup and database connection
│       ├── config/                MongoDB and DNS configuration
│       ├── middleware/            Authentication, database readiness, errors
│       ├── models/                User and task schemas
│       └── routes/                Authentication and task endpoints
├── package.json                   Root development/build scripts
└── README.md
```

## Requirements

- Node.js 20.19 or newer and npm
- A MongoDB Atlas database and connection URI for account/task persistence

## Installation

Install dependencies in each project directory:

```bash
npm install
cd server
npm install
cd ../client
npm install
cd ..
```

Create `server/.env` from `server/.env.example`. Set `MONGODB_URI` to the Atlas connection URI and `JWT_SECRET` to a random secret with at least 32 characters. Keep this file private; Git ignores all `.env` files. Use an Atlas database user with only the required database permissions and allowlist the development machine's IP in Atlas Network Access.

The API starts without `MONGODB_URI` so frontend development can continue; database-backed endpoints return `503` until a database is connected. No in-memory or sample task data is used.

## Environment variables

| Variable | File | Purpose |
| --- | --- | --- |
| `PORT` | `server/.env` | API port; defaults to `4000` |
| `NODE_ENV` | `server/.env` | Set to `production` to enable the cookie's `Secure` flag |
| `MONGODB_URI` | `server/.env` | MongoDB Atlas connection URI |
| `JWT_SECRET` | `server/.env` | JWT signing secret; at least 32 characters |
| `JWT_EXPIRES_IN` | `server/.env` | Session token lifetime; defaults to `7d` |
| `CLIENT_ORIGIN` | `server/.env` | Exact allowed frontend origin; local default is `http://127.0.0.1:5173` |
| `VITE_API_URL` | `client/.env.local` | API base URL; local default is `http://127.0.0.1:4000/api` |

For MongoDB Atlas `mongodb+srv` URIs, the backend configures Node's process-local DNS resolver to use Google and Cloudflare public DNS before loading Mongoose or opening the connection. This changes DNS behavior inside the backend process only; it does not change Windows DNS settings. The network running the backend must allow DNS queries to those resolvers.

Never commit real passwords, JWT secrets, or connection strings. The `.env.example` files contain setup placeholders/default local URLs only.

## Run the applications

Run each service in its own terminal.

Backend:

```bash
cd server
npm run dev
```

Frontend:

```bash
cd client
npm run dev
```

Open <http://127.0.0.1:5173/>. The API listens at <http://127.0.0.1:4000/>. The root `npm run dev` command starts both services together. To create the production frontend bundle, run `npm run build` from the project root.

## API overview

All endpoints use the `/api` prefix. Authenticated routes require the JWT cookie.

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/health` | API health check |
| `POST` | `/auth/register` | Create an account and start a session |
| `POST` | `/auth/login` | Start a session |
| `POST` | `/auth/logout` | Clear the browser session cookie |
| `GET` | `/auth/me` | Read the signed-in profile |
| `PATCH` | `/auth/profile` | Update name and email |
| `POST` | `/auth/change-password` | Verify the current password and set a new one |
| `GET` | `/tasks` | List owned tasks; supports `search`, `status`, and `priority` query parameters |
| `GET` | `/tasks/summary` | Read signed-in user's overview counts |
| `GET` | `/tasks/:id` | Read one owned task |
| `POST` | `/tasks` | Create a task |
| `PATCH` | `/tasks/:id` | Edit an owned task |
| `PATCH` | `/tasks/:id/status` | Complete or reopen an owned task |
| `DELETE` | `/tasks/:id` | Delete an owned task |

## Authentication and task privacy

- Passwords are hashed with bcryptjs using 12 salt rounds; the password hash is excluded from normal user queries.
- The API signs JWTs with `JWT_SECRET` and stores them in an HTTP-only, `SameSite=Strict` cookie. The cookie is `Secure` in production.
- CORS allows the configured exact frontend origin and credentials; the frontend sends requests with `credentials: 'include'`.
- Authentication endpoints are rate limited. Helmet sets security headers, and JSON request bodies are size limited.
- The backend derives `req.userId` only from the verified JWT. It never accepts a user ID from frontend task data.
- Every task list, summary, detail, update, completion/reopen, and delete query is scoped by both task ID (when applicable) and authenticated `userId`. Cross-account task attempts return not found. The frontend does not implement task sharing, assignment, or admin access.

Logout clears the browser cookie. Since the JWT is stateless, a separately copied token remains valid until its configured expiry.

## Testing

From `server/`, run the API smoke checks:

```bash
npm run check
```

For Atlas-backed registration, login, task, profile, summary, CORS, and two-user privacy checks:

```bash
npm run check:integration
```

The integration test creates uniquely named temporary users and tasks, exercises both sides of ownership enforcement, then deletes only those test records. Run it against a development/test Atlas database, not production. It does not use existing account data.

For the React production build, run from the project root:

```bash
npm run build
```

## Assignment submission

Submit the GitHub repository link with the frontend, backend, and this README. Add application screenshots when available and ensure the repository is accessible to the reviewer.
