# Uptime Monitor — Viva / Presentation Guide

## 1. Two-Minute Project Pitch

> My project is **Uptime Monitor**, a full-stack web application that helps a user keep track of website availability. The frontend is built with React and Vite. It has registration, login, a protected dashboard, monitor creation and editing, and a details page showing recent checks and response times.
>
> When a user registers, the Express backend hashes the password with bcrypt and saves the account in MongoDB through Mongoose. On login, the backend checks the password and returns a JWT. The frontend keeps the token in local storage and sends it as a bearer token when requesting protected monitor data.
>
> A monitor contains a name, URL, and check interval. The backend's cron checker runs every minute, finds monitors that are due, requests each URL with a timeout, and classifies an HTTP response below 400 as up. It writes each result and response time to the check-log collection, then updates the monitor's current status and last-check time. If a monitor changes to down, the backend attempts to email its owner.
>
> The dashboard refreshes its monitor list periodically, and the details page shows up to 50 recent check records. There are also OS-lab files illustrating scheduling algorithms, worker threads, semaphores, and race conditions. Those modules are present in the code, but the current server does not mount their API router, so I distinguish them from the active monitoring flow.
>
> Overall, the project connects a React interface, authenticated REST endpoints, MongoDB persistence, and a scheduled monitoring process in one application.

## 2. Memorize the End-to-End Data Flow

Use this sequence when explaining the implementation:

1. **User signs in:** React submits credentials to `POST /api/auth/login`.
2. **Backend verifies:** Express finds the user in MongoDB and bcrypt compares the submitted password with the stored hash.
3. **Token is returned:** The backend signs a JWT; the frontend stores it and sends `Authorization: Bearer <token>` on protected requests.
4. **User creates a monitor:** React posts its name, URL, and interval to `/api/monitors`; JWT middleware identifies the owner and Mongoose saves the monitor.
5. **Scheduled check runs:** `node-cron` triggers `checker.js` each minute. It loads monitors and selects the ones whose interval has elapsed.
6. **Result is persisted:** Axios requests the monitor URL, measures response time, and the backend creates a `CheckLog` record and updates the monitor status and `lastChecked`.
7. **User sees the result:** The dashboard/detail page fetches monitor data and renders status/history. A down transition triggers an email attempt through Nodemailer.

**Short version:** `React → Express/JWT → Mongoose/MongoDB`; independently, `cron → URL check → CheckLog + Monitor update → dashboard/email`.

## 3. Ten Likely Evaluator Questions

### 1. What problem does the project solve?

It lets a user save website URLs and see their availability, response times, and recent check history without manually checking each site.

### 2. What is the frontend/backend/database stack?

React with Vite is the frontend; Node.js and Express provide the REST API; MongoDB stores data through Mongoose.

### 3. How do you protect monitor endpoints?

The frontend sends a JWT in the `Authorization: Bearer ...` header. The auth middleware verifies it with `JWT_SECRET`, stores the decoded user ID on `req.userId`, and monitor queries use that ID to scope access.

### 4. How are passwords stored?

The backend hashes passwords with `bcryptjs` using a cost factor of 10. Login compares the submitted password to the stored hash rather than storing plain text.

### 5. How does the automatic monitor checker work?

`checker.js` schedules a cycle every minute, loads monitors, filters those due based on `interval` and `lastChecked`, checks them over HTTP with a 10-second timeout, and saves the result.

### 6. How is a site classified as up or down?

An HTTP status below 400 is classified as `up`. A status of 400 or higher, or a request error, is classified as `down`.

### 7. What data is stored for each check?

A `CheckLog` stores the monitor reference, status, response time, and check timestamp. The `Monitor` document stores its current status and last-check time.

### 8. How is response time measured?

The checker records the time immediately before the HTTP request and subtracts it from the time after the request finishes or fails. The result is stored in milliseconds.

### 9. What happens when a website goes down?

The monitor status is updated and a check log is saved. When the stored status changes to down, the backend attempts to send an alert email to the monitor owner's email address.

### 10. What would you improve or finish next?

I would mount and test the OS-lab/plans/order/payment routes before presenting them as working features, add the missing Stripe dependency if enabling payments, and persist the monitor priority field used by the UI. I would also add automated backend tests and make the API URL configurable.

## 4. Technical Terms to Know

| Term | Simple explanation in this project |
|---|---|
| **REST API** | HTTP endpoints used by the React frontend to exchange JSON with Express. |
| **JWT (JSON Web Token)** | Signed token returned at login and verified by middleware for protected API requests. |
| **Middleware** | Express function that runs before a route; here it checks the JWT and attaches the user ID. |
| **Mongoose schema/model** | Defines MongoDB document fields and provides operations such as `find`, `create`, and `update`. |
| **Cron job** | Scheduled task; `node-cron` starts the monitor-check cycle once per minute. |
| **Polling** | The frontend re-fetches data on a timer; dashboard and monitor details reload every 30 seconds. |
| **Response time** | Elapsed milliseconds for a URL check, measured with `Date.now()`. |
| **Concurrency limit / semaphore** | The active checker uses a counting semaphore to allow at most five monitor checks at a time. |
| **Race condition** | A result that depends on the timing/order of concurrent operations; separate OS-lab files demonstrate one. |
| **Mutex / critical section** | A lock concept used to ensure only one operation accesses shared state at a time in the OS-lab examples. |
| **Producer-consumer / bounded buffer** | OS-lab pattern in which producers enqueue jobs and worker consumers take them from a finite-capacity buffer. |
| **Worker thread** | Node.js thread used by the OS-lab demo code to process jobs separately from the main thread. |
| **Aggregation** | MongoDB pipeline used by `/api/activity/today` to group activity seconds and visits by domain. |

## 5. Accuracy Notes for the Presentation

- Say that the core working flow is registration/login, monitor CRUD, scheduled checks, check history, and activity API support.
- Do not say that OS Lab API calls currently work end-to-end: `routes/os.js` exists and the frontend calls `/api/os`, but `server.js` does not mount it.
- The plans, payment, and order route files are also not mounted. Payment code additionally imports `stripe`, which is absent from the backend dependency manifest.
- The monitor form sends `priority`, but the `Monitor` schema has no `priority` field, so it is not persisted as currently written.
- The frontend detail page computes uptime using the latest 50 logs returned by the API; avoid describing that value as a lifetime uptime calculation.
