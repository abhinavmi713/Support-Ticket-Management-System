# HelpDesk: Support Ticket Management System

A full-stack mini helpdesk where users raise support tickets and administrators triage, respond to and resolve them. Built with **Node.js, Express, MongoDB and React**, with JWT authentication, role-based access control, an event-driven activity/notification pipeline, email notifications, and an admin analytics dashboard.

> **Live demo:** https://support-ticket-helpdesk.onrender.com
>
> | Role  | Email                  | Password       |
> | ----- | ---------------------- | -------------- |
> | Admin | `admin@helpdesk.com`   | `Admin@1234`   |
> | Admin | `support@helpdesk.com` | `Support@1234` |
> | User  | `john@example.com`     | `User@1234`    |
> | User  | `priya@example.com`    | `User@1234`    |
>
> Hosted on Render's free plan: the first request after 15 minutes of inactivity can take up to a minute while the instance wakes up. Emails are generated and logged but not delivered on the demo (no SMTP configured); run with Docker Compose to see them in the Mailpit inbox.

---

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Running with Docker](#running-with-docker)
- [Testing](#testing)
- [API overview](#api-overview)
- [Database design](#database-design)
- [Implementation decisions](#implementation-decisions)
- [Deployment](#deployment)
- [Project structure](#project-structure)

Detailed documents: [API reference](documentation/API.md) · [Database design](documentation/DATABASE.md) · [Deployment guide](documentation/DEPLOYMENT.md) · [Postman collection](postman/HelpDesk.postman_collection.json)

---

## Features

### Core requirements

| Area | What is implemented |
| --- | --- |
| **Authentication** | Register / login / logout, bcrypt password hashing, JWT (HS256) in an `httpOnly` cookie for the browser and `Authorization: Bearer` for API clients |
| **Roles** | `user` and `admin`; every protected route checks role and ownership on the server |
| **Tickets (users)** | Create, view own tickets, edit and delete while `open`, track status with a progress tracker, comment |
| **Tickets (admins)** | View all tickets, filter by status/priority/category/assignee, change status (with a transition state machine) and priority, assign to an admin, delete any ticket |
| **Comments** | Owners comment on their tickets, admins respond to any ticket; closed tickets are read-only |
| **Event-driven workflow** | `ticket.created`, `ticket.updated`, `ticket.status_changed`, `ticket.resolved`, `ticket.assigned`, `ticket.deleted`, `comment.added` are published on an internal event bus; listeners write an **activity log** and create **in-app + email notifications** |
| **Validation & errors** | Zod schemas for body/query/params, consistent JSON error envelope, centralized error handler mapping Mongoose/JWT/JSON errors |
| **Security** | Helmet headers, CORS allow-list, rate limiting (stricter on auth), NoSQL-injection sanitizing, request size limits, timing-safe login, ownership checks that return `404` instead of leaking existence |

### Bonus features

- **Search & pagination**: search by title, description or ticket number, paginated with metadata
- **Sorting & advanced filtering**: multi-value filters, severity-aware priority sort, date range, assignee filter; filters live in the URL so views are shareable
- **Admin dashboard**: KPIs (open, in progress, urgent, unassigned, average resolution time), 14-day volume trend, status/priority/category charts, recent activity
- **User dashboard**: personal stats, status breakdown, recent tickets
- **Email notifications**: Nodemailer over SMTP, HTML templates; Mailpit inbox included in Docker Compose
- **In-app notifications**: bell with unread badge, notification centre, mark read / mark all read
- **User management**: admins search users, promote/demote, activate/deactivate (with last-admin protection)
- **Automated tests**: 43 backend integration tests (Vitest + Supertest against real MongoDB) and frontend component tests; Postman collection runnable with Newman
- **React frontend**: responsive, accessible UI with loading skeletons, empty states, error states and toasts
- **Docker**: multi-stage image, Docker Compose with MongoDB and Mailpit, GitHub Actions CI

---

## Tech stack

| Layer | Technology | Why |
| --- | --- | --- |
| Runtime | Node.js 22, Express 4 | Required stack; mature middleware ecosystem |
| Database | MongoDB 7 + Mongoose | Document model fits tickets/comments/logs; schema validation and indexes via Mongoose |
| Auth | jsonwebtoken, bcryptjs | Stateless JWT sessions, adaptive password hashing |
| Validation | Zod | One schema validates, coerces and documents each request |
| Security | helmet, cors, express-rate-limit, express-mongo-sanitize | Defence in depth with standard, well-reviewed middleware |
| Email | Nodemailer | Works with any SMTP provider; JSON transport fallback for local dev |
| Frontend | React 18, Vite, React Router 7 | Fast dev server and build, code-split routes |
| Data fetching | TanStack Query | Caching, background refresh, loading/error states and cache invalidation |
| Styling | Tailwind CSS | Consistent design tokens, responsive utilities |
| Charts | Recharts | Declarative SVG charts |
| Testing | Vitest, Supertest, Testing Library | Same runner for API and UI tests |
| DevOps | Docker, Docker Compose, GitHub Actions, Render | Reproducible builds and one-click deploy |

---

## Architecture

```
┌──────────────────────────┐      HTTPS (JSON, httpOnly cookie)     ┌───────────────────────────────────────────────┐
│  React SPA (Vite build)  │ ─────────────────────────────────────▶ │  Express API                                  │
│  React Router, TanStack  │                                        │                                               │
│  Query, Tailwind         │ ◀───────────────────────────────────── │  helmet → cors → rate limit → json → sanitize │
└──────────────────────────┘                                        │       │                                       │
                                                                    │       ▼                                       │
                                                                    │  routes → authenticate → authorize → validate │
                                                                    │       │                                       │
                                                                    │       ▼                                       │
                                                                    │  controllers (HTTP only)                      │
                                                                    │       │                                       │
                                                                    │       ▼                                       │
                                                                    │  services (business rules) ──publish──┐       │
                                                                    │       │                               ▼       │
                                                                    │       │                         Event bus     │
                                                                    │       │                     ┌──────┴──────┐   │
                                                                    │       │              activity log   notifications
                                                                    │       │              listener       listener ─┼──▶ SMTP
                                                                    │       ▼                     │             │   │
                                                                    │  Mongoose models ◀──────────┴─────────────┘   │
                                                                    └───────┼───────────────────────────────────────┘
                                                                            ▼
                                                                         MongoDB
```

**Layers**

- **Routes** declare the URL, middleware chain and validation schema. Nothing else.
- **Middleware** handles cross-cutting concerns: `authenticate` (JWT → user), `authorize(role)`, `validate(schemas)`, rate limiting, error handling.
- **Controllers** translate HTTP to service calls and shape responses. No business logic.
- **Services** own business rules: ownership, editable states, status transitions, assignment rules, cascading deletes. They publish domain events.
- **Event listeners** react to events without the service knowing about them: one writes the audit log, one creates notifications and sends email. A failing listener never fails the request.
- **Models** define schema, validation, indexes and derived fields (ticket number, priority rank, resolution timestamps).

In production the Express server also serves the built React app, so the whole system deploys as **one container on one origin**, which keeps the auth cookie first-party and avoids CORS in production.

---

## Getting started

### Prerequisites

- Node.js 20+ (22 recommended)
- MongoDB 6+ running locally, or a MongoDB Atlas connection string

### 1. Install

```bash
git clone https://github.com/<your-username>/Support-Ticket-Management-System.git
cd Support-Ticket-Management-System
npm install          # root dev tooling (concurrently)
npm run install:all  # backend + frontend dependencies
```

### 2. Configure

```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env` and at minimum set `MONGODB_URI` and a long random `JWT_SECRET`. All variables are documented in [`backend/.env.example`](backend/.env.example).

### 3. Seed demo data (optional but recommended)

```bash
npm run seed
```

Creates 2 admins, 2 users and 10 tickets with comments, assignments and history.

### 4. Run

```bash
npm run dev
```

- Frontend: http://localhost:5173 (Vite proxies `/api` to the backend)
- API: http://localhost:5000/api

To run the production build locally on a single port:

```bash
npm run build && npm start   # http://localhost:5000
```

---

## Running with Docker

```bash
docker compose up -d --build
docker compose exec app node src/scripts/seed.js --reset   # optional demo data
```

| Service | URL |
| --- | --- |
| App (frontend + API) | http://localhost:5000 |
| Mailpit (captured emails) | http://localhost:8025 |
| MongoDB | internal only |

Every notification email the app sends shows up in Mailpit. Stop with `docker compose down` (add `-v` to delete the database volume).

---

## Testing

```bash
npm test                  # backend + frontend
npm test --prefix backend # API integration tests (needs MongoDB, uses the helpdesk_test database)
npm run lint
```

- **Backend (43 tests)**: auth, validation, ownership/authorization, status transitions, assignment rules, search/filter/sort/pagination, comments, the event pipeline (activity logs and notifications), admin user management, dashboard aggregation, error handling and security headers.
- **Frontend**: form validation, server error mapping, pagination and badge components.
- **API collection**: `npx newman run postman/HelpDesk.postman_collection.json` runs all 30 requests against a seeded server.

Set `MONGODB_URI_TEST` to run the backend tests against a different MongoDB instance.

---

## API overview

Base URL: `/api`. Full request/response reference in [documentation/API.md](documentation/API.md).

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Create a user account |
| POST | `/auth/login` | Public | Log in, sets cookie and returns JWT |
| POST | `/auth/logout` | Public | Clear auth cookie |
| GET | `/auth/me` | Auth | Current user |
| GET | `/tickets` | Auth | List tickets (own for users, all for admins) with search/filter/sort/pagination |
| POST | `/tickets` | Auth | Create a ticket |
| GET | `/tickets/:id` | Owner / Admin | Ticket details |
| PATCH | `/tickets/:id` | Owner (open) / Admin | Edit title, description, category, priority |
| DELETE | `/tickets/:id` | Owner (open) / Admin | Delete ticket and its comments |
| PATCH | `/tickets/:id/status` | Admin | Change status |
| PATCH | `/tickets/:id/assign` | Admin | Assign to an admin or unassign |
| GET | `/tickets/:id/activity` | Owner / Admin | Ticket audit trail |
| GET | `/tickets/:id/comments` | Owner / Admin | List comments |
| POST | `/tickets/:id/comments` | Owner / Admin | Add comment / admin response |
| GET | `/dashboard/stats` | Auth | Statistics (scoped to the user, global for admins) |
| GET | `/notifications` | Auth | Notifications with unread count |
| PATCH | `/notifications/:id/read` | Auth | Mark one read |
| PATCH | `/notifications/read-all` | Auth | Mark all read |
| GET | `/admin/users` | Admin | Search and list users |
| GET | `/admin/users/admins` | Admin | Active admins (assignment options) |
| PATCH | `/admin/users/:id` | Admin | Change role / activate / deactivate |
| GET | `/admin/activity` | Admin | System-wide activity log |
| GET | `/health` | Public | Liveness and database status |

---

## Database design

Six collections. Full field list, indexes and reasoning in [documentation/DATABASE.md](documentation/DATABASE.md).

```
User 1 ──── * Ticket (createdBy)        Ticket 1 ──── * Comment
User 1 ──── * Ticket (assignedTo)       Ticket 1 ──── * ActivityLog
User 1 ──── * Comment (author)          Ticket 1 ──── * Notification
User 1 ──── * Notification (recipient)  Counter: atomic sequence for ticket numbers
```

- **Referencing over embedding** for comments, logs and notifications, since they grow without bound and are queried independently.
- **Compound indexes** match the real query shapes: `{createdBy, createdAt}` for "my tickets", `{status, priorityRank, createdAt}` for the admin queue, `{ticket, createdAt}` for threads and timelines, `{recipient, read, createdAt}` for the notification bell.
- **Derived fields**: `priorityRank` for severity sorting, `commentCount` to avoid counting per row, `resolvedAt` / `closedAt` for resolution metrics.
- **TTL index** expires notifications after 90 days; activity logs are kept as an audit trail even after a ticket is deleted.

---

## Implementation decisions

1. **Service layer + event bus.** Services enforce rules and publish events; side effects (audit log, notifications, email) are listeners. Adding a new reaction such as a Slack webhook means adding a listener, not editing ticket code. The bus runs handlers asynchronously and isolates failures, so a slow or failing SMTP server never slows down or breaks an API request.
2. **Authorization in the service layer, not only in routes.** Route middleware checks the role; services check ownership and state (for example "owners may edit only open tickets"). A user requesting another user's ticket receives `404`, not `403`, so ticket IDs cannot be enumerated.
3. **JWT in an `httpOnly` cookie.** The SPA never touches the token, so XSS cannot steal it. `SameSite=Lax` plus JSON-only endpoints and a CORS allow-list mitigate CSRF. The token is also returned in the body and accepted as a Bearer header so Postman and other API clients work.
4. **User re-loaded on every request.** The JWT only proves identity; the role and active flag come from the database, so demoting or deactivating someone takes effect immediately instead of when their token expires.
5. **Status state machine.** Allowed transitions are declared once (`STATUS_TRANSITIONS`) and enforced by the service; the UI only offers valid next states.
6. **Validation at the edge with Zod.** Every body, query and param is parsed, coerced, trimmed and stripped before it reaches a controller, and unknown fields on updates are rejected (`.strict()`), which prevents mass assignment of `status` or `createdBy`.
7. **Human-readable ticket numbers** (`TCK-1001`) from an atomic counter (`findOneAndUpdate` + `$inc`), which is safe under concurrent creates.
8. **Single deployable unit.** Express serves the built SPA in production: one container, one origin, no CORS or third-party cookie issues.
9. **Real database in tests.** Integration tests run against MongoDB rather than mocks, so indexes, aggregations and Mongoose hooks are exercised exactly as in production.

---

## Deployment

**Live:** https://support-ticket-helpdesk.onrender.com (health: [`/api/health`](https://support-ticket-helpdesk.onrender.com/api/health))

The app runs as a single Docker web service on **Render** (Singapore) with **MongoDB Atlas** (AWS Mumbai) as the database. Step-by-step instructions, environment variables and alternatives (Railway, Docker on a VM) are in [documentation/DEPLOYMENT.md](documentation/DEPLOYMENT.md).

```bash
# Render: New → Blueprint → select this repository (uses render.yaml)
# The only value to provide is MONGODB_URI. JWT_SECRET is generated, and SEED_DEMO_DATA=true
# creates the demo accounts above on first boot. Add SMTP_* variables for real email delivery.
```

---

## Project structure

```
.
├── backend/
│   ├── src/
│   │   ├── config/        # env parsing, DB connection, domain constants
│   │   ├── models/        # Mongoose schemas and indexes
│   │   ├── validators/    # Zod request schemas
│   │   ├── middleware/    # auth, validation, rate limiting, error handling
│   │   ├── routes/        # route definitions
│   │   ├── controllers/   # HTTP adapters
│   │   ├── services/      # business logic, email, bootstrap
│   │   ├── events/        # event bus, event names, listeners
│   │   ├── utils/         # ApiError, JWT, pagination, logger
│   │   ├── scripts/       # seed script
│   │   ├── app.js         # Express app factory
│   │   └── server.js      # startup and graceful shutdown
│   └── tests/             # Vitest + Supertest integration tests
├── frontend/
│   └── src/
│       ├── api/           # axios client and endpoint functions
│       ├── context/       # auth context
│       ├── components/    # ui, layout, tickets, dashboard
│       ├── hooks/         # URL-synced filters, debounce
│       ├── pages/         # route-level pages (user + admin)
│       └── lib/           # constants and formatters
├── documentation/         # API, database and deployment docs
├── postman/               # Postman collection
├── Dockerfile             # multi-stage production image
├── docker-compose.yml     # app + MongoDB + Mailpit
├── render.yaml            # Render blueprint
└── .github/workflows/     # CI: lint, test, build, docker
```
