# Uptime Monitor — Project Documentation

## 1. Project Overview

Uptime Monitor is a web application for registering websites, checking their availability, and reviewing recent check results. A signed-in user can create and manage monitors, see whether each site is up or down, and view response times and recent check history.

The backend periodically checks saved monitor URLs. It records each result in MongoDB, updates the monitor's latest status, and attempts to email the account holder when a monitor changes to down.

## 2. Problem Statement

Website owners need a simple way to notice availability problems without repeatedly opening each site themselves. This project provides a dashboard and a scheduled backend checker that:

- stores a user's website monitors;
- checks due URLs on a schedule;
- records status and response time for each check;
- presents monitor status and recent history in the frontend.

## 3. Tech Stack and Architecture

### Frontend

- React 19 with JSX
- Vite development server and build tool
- React Router for page navigation
- React Bootstrap and Bootstrap CSS for UI components and layout
- Axios for HTTP requests
- React context and `localStorage` for the current login state

The frontend is a single-page application. Its API requests currently target `http://localhost:3000` directly.

### Backend

- Node.js with CommonJS modules
- Express 5 for HTTP routes and JSON handling
- Mongoose for MongoDB models and queries
- `jsonwebtoken` for signed login tokens
- `bcryptjs` for password and reset-code hashing
- `node-cron` and Axios for scheduled website checks
- Nodemailer for email alerts and password-reset codes

### Database

- MongoDB, database name `uptimedb`
- Connection string is hard-coded in `db.js` as `mongodb://localhost:27017/uptimedb`.

### Request and monitoring architecture

```text
React pages
    │ Axios requests (localhost:3000)
    ▼
Express server ── JWT middleware for protected route groups
    │
    ├── Auth / monitor / activity route handlers
    │       └── Mongoose models ── MongoDB
    │
    └── Cron checker (every minute)
            ├── Axios HTTP checks against due monitor URLs
            ├── CheckLog records and Monitor status updates
            └── Nodemailer down-alert attempt
```

The cron checker is separate from the OS-lab scheduling/worker-thread code. The running checker uses `checker.js`; it does not dispatch checks through the OS-lab engine.

## 4. Folder Structure and Key Modules

```text
uptime-backend/
├── checker.js                 # Scheduled monitor checks, status updates, logs, alerts
├── db.js                      # MongoDB connection
├── mailer.js                  # Down alerts and password-reset email
├── server.js                  # Express setup and active route mounting
├── middleware/
│   └── auth.js                # JWT verification; sets req.userId
├── models/
│   ├── Activity.js            # User activity record
│   ├── CheckLog.js            # One monitor check result
│   ├── Monitor.js             # Monitor configuration and current status
│   ├── Order.js               # Order schema (route is not mounted)
│   ├── Plan.js                # Plan schema (route is not mounted)
│   └── User.js                # Account and password-reset fields
├── os/                        # Additional OS/check worker and demo modules
├── oslab/                     # Scheduling, bounded buffer, semaphore, worker demos
└── routes/
    ├── activity.js            # Activity API
    ├── auth.js                # Registration, login, password reset
    ├── monitors.js             # Authenticated monitor CRUD and check history
    ├── os.js                  # OS-lab API (not mounted by server.js)
    ├── order.js               # Order API (not mounted by server.js)
    ├── payment.js             # Payment API (not mounted by server.js)
    └── plans.js               # Plans API (not mounted by server.js)

uptime-frontend/
├── src/
│   ├── App.jsx                # Client-side routes
│   ├── context/AuthContext.jsx # Login state saved in localStorage
│   ├── components/            # Navbar, protected route, cards, status pill
│   └── pages/                 # Login, registration, dashboard, monitor, OS lab pages
├── public/                    # Static public assets
├── index.html                 # Vite HTML entry
├── package.json               # Frontend dependencies and scripts
└── vite.config.js             # Vite React configuration
```

### Main MongoDB models

- **User:** name, unique email, hashed password, and optional hashed reset OTP/expiry.
- **Monitor:** name, URL, interval in minutes, current status, last-check time, and owning user.
- **CheckLog:** monitor reference, status, response time, and check timestamp.
- **Activity:** user, domain, optional title, start time, and duration in seconds.

`Plan` and `Order` schemas also exist, but the corresponding route modules are not mounted by the current server.

## 5. Active API Endpoints

Base URL: `http://localhost:3000`

The server currently mounts only `/api/auth`, `/api/monitors`, and `/api/activity`. Monitor and activity requests require:

```http
Authorization: Bearer <JWT>
Content-Type: application/json
```

### Health check

| Method | Path | Auth | Behavior |
|---|---|---:|---|
| GET | `/` | No | Returns the text `Uptime server running`. |

### Authentication

| Method | Path | Auth | Request body / result |
|---|---|---:|---|
| POST | `/api/auth/register` | No | `{ "name": "Ari", "email": "ari@example.com", "password": "example-password" }`; creates account and returns `201` with `{ "message": "Registered", "userId": "<id>" }`. |
| POST | `/api/auth/login` | No | `{ "email": "ari@example.com", "password": "example-password" }`; returns `{ "token": "<JWT>", "user": { "id": "<id>", "name": "Ari", "email": "ari@example.com" } }`. |
| POST | `/api/auth/forgot-password` | No | `{ "email": "ari@example.com" }`; returns the same message whether the email exists or not. A six-digit code is generated for a matching account and expires in 10 minutes. |
| POST | `/api/auth/reset-password` | No | `{ "email": "ari@example.com", "otp": "123456", "newPassword": "new-example-password" }`; validates the code, updates the hashed password, and clears reset fields. |

Example login:

```http
POST /api/auth/login
Content-Type: application/json
```

```json
{ "email": "ari@example.com", "password": "example-password" }
```

```json
{
  "token": "<JWT>",
  "user": { "id": "<id>", "name": "Ari", "email": "ari@example.com" }
}
```

### Monitors

Every endpoint below requires a bearer token. Monitor queries are scoped to `req.userId`.

| Method | Path | Behavior |
|---|---|---|
| POST | `/api/monitors` | Creates a monitor for the signed-in user. Body: `{ "name": "Main site", "url": "https://example.com", "interval": 5 }`. Returns `201` with the created monitor document. |
| GET | `/api/monitors` | Returns the user's monitors, newest first. |
| GET | `/api/monitors/:id` | Returns `{ "monitor": <monitor>, "logs": [...] }`; logs are newest first and limited to 50. |
| PUT | `/api/monitors/:id` | Updates the user's matching monitor with the request body; returns the updated monitor. |
| DELETE | `/api/monitors/:id` | Deletes the user's matching monitor and its check logs; returns `{ "message": "Deleted" }`. |

Example create request:

```http
POST /api/monitors
Authorization: Bearer <JWT>
Content-Type: application/json
```

```json
{ "name": "Main site", "url": "https://example.com", "interval": 5 }
```

The returned document includes generated MongoDB fields such as `_id`, `user`, `status` (initially `pending`), and timestamps.

### Activity

Every endpoint below requires a bearer token.

| Method | Path | Behavior |
|---|---|---|
| POST | `/api/activity` | Saves `{ "domain": "example.com", "title": "Example", "startedAt": "2026-12-22T10:00:00.000Z", "seconds": 45 }`; returns the created record with `201`. `startedAt` defaults to the current time. |
| GET | `/api/activity/today` | Returns today's aggregate seconds and visit count per domain, plus up to 50 recent records. |
| DELETE | `/api/activity` | Deletes all activity records belonging to the signed-in user; returns `{ "message": "All activity deleted" }`. |

Example summary shape:

```json
{
  "totalSeconds": 45,
  "sites": [{ "domain": "example.com", "seconds": 45, "visits": 1 }],
  "recent": ["<activity record>"]
}
```

## 6. Route Modules Present but Not Active

These APIs have route files, but `server.js` does not mount their routers. Requests to these paths therefore are not available through the running Express app as currently wired:

- `routes/os.js`: defines `/api/os/algorithms`, `/schedule`, `/compare`, `/race`, and `/status`; the frontend OS Lab page calls `/api/os`.
- `routes/plans.js`: defines `GET /api/plans`.
- `routes/payment.js`: defines `POST /api/payment/create-payment-intent`.
- `routes/order.js`: defines `POST /api/order/confirm` and `GET /api/order/my-orders`.

The payment/order code imports the `stripe` package, but `stripe` is not listed in the backend `package.json`. These should be described as present/incomplete modules, not as working features of the currently started server.

## 7. Setup and Installation

### Requirements

- Node.js and npm
- A local MongoDB server listening at `mongodb://localhost:27017`

### Configure the backend

Create or update `uptime-backend/.env` with the values needed for authentication and email. Use your own values; do not commit secrets.

```env
JWT_SECRET=replace-with-a-long-random-secret
EMAIL_USER=your-gmail-address
EMAIL_PASS=your-mail-credential
```

`JWT_SECRET` is needed to sign and verify login tokens. `EMAIL_USER` and `EMAIL_PASS` configure the Gmail Nodemailer transport; email features require valid credentials. MongoDB's URI is currently hard-coded in `db.js`, not read from an environment variable.

### Install and run the backend

```powershell
Set-Location 'D:\my-full-stack-app\full stack awd\uptime-backend'
npm install
node server.js
```

The API listens on port `3000`. The backend package does not define a start script, so use `node server.js`.

### Install and run the frontend

In another terminal:

```powershell
Set-Location 'D:\my-full-stack-app\full stack awd\uptime-frontend'
npm install
npm run dev
```

Open the local URL printed by Vite. The frontend calls the backend at `http://localhost:3000`; that URL is hard-coded in the page components.

### Available frontend checks

```powershell
npm run build
npm run lint
```

The backend's `test` script currently prints that no test is specified and exits with an error.

## 8. Implementation Notes and Current Limits

- The cron job wakes once per minute and selects monitors whose configured interval has elapsed. A URL request has a 10-second timeout.
- Up/down is decided from the HTTP status code: below 400 is `up`; 400 or above and request errors are `down`.
- Check history in monitor details is limited to the latest 50 entries; the displayed uptime percentage is calculated from those returned entries.
- The checker limits concurrent URL checks to five and avoids overlapping checker cycles.
- The server currently mounts only authentication, monitor, and activity routes. The OS-lab UI and plans/payment/order route modules are not connected in `server.js`.
- The monitor schema does not define `priority`, although the add/edit form sends it. Mongoose therefore does not persist that form value in the monitor document.
