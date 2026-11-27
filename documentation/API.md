# API Reference

Base URL: `http://localhost:5000/api` (local) or `https://<your-deployment>/api`.

A ready-to-run Postman collection is in [`postman/HelpDesk.postman_collection.json`](../postman/HelpDesk.postman_collection.json).

## Conventions

### Authentication

Login and register set an `httpOnly` cookie named `helpdesk_token` and also return the JWT in the response body. Protected endpoints accept either:

- the cookie (used by the web app), or
- `Authorization: Bearer <token>` (Postman, scripts, mobile clients).

Tokens are HS256-signed, expire after `JWT_EXPIRES_IN` (default `1d`) and contain only `sub` (user id) and `role`. The user is re-loaded on every request, so deactivation and role changes apply immediately.

### Response envelope

Success:

```json
{
  "success": true,
  "data": { },
  "meta": { "page": 1, "limit": 10, "total": 42, "totalPages": 5, "hasNextPage": true, "hasPrevPage": false },
  "message": "Ticket created"
}
```

`meta` appears on paginated lists, `message` on mutations.

Error:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [{ "field": "body.title", "message": "Title must be at least 5 characters" }]
  }
}
```

| Status | `code` | When |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | Malformed JSON, invalid status transition, business rule violation |
| 401 | `UNAUTHORIZED` | Missing, invalid or expired token; deactivated account |
| 403 | `FORBIDDEN` | Authenticated but not allowed (wrong role, ticket not editable) |
| 404 | `NOT_FOUND` | Resource missing **or owned by someone else** |
| 409 | `CONFLICT` | Duplicate email, commenting on a closed ticket, editing a closed ticket |
| 413 | `PAYLOAD_TOO_LARGE` | Body over 100 KB |
| 422 | `VALIDATION_ERROR` | Body, query or params failed validation |
| 429 | `TOO_MANY_REQUESTS` | Rate limit exceeded |
| 500 | `INTERNAL_ERROR` | Unexpected error (details are logged, never returned in production) |

### Rate limits

- All `/api` routes: 600 requests per 15 minutes per IP.
- `/auth/register` and `/auth/login`: 20 failed attempts per 15 minutes per IP (successful requests are not counted).

### Enumerations

| Field | Values |
| --- | --- |
| `role` | `user`, `admin` |
| `status` | `open`, `in_progress`, `resolved`, `closed` |
| `priority` | `low`, `medium`, `high`, `urgent` |
| `category` | `technical`, `billing`, `account`, `feature_request`, `bug`, `general` |

### Status transitions

| From | Allowed to |
| --- | --- |
| `open` | `in_progress`, `resolved`, `closed` |
| `in_progress` | `open`, `resolved`, `closed` |
| `resolved` | `in_progress`, `closed` |
| `closed` | `open` (reopen) |

---

## Health

### `GET /health`

Public. Returns `200` when the database is connected, `503` otherwise.

```json
{ "success": true, "data": { "status": "ok", "database": "connected", "uptime": 132.4 } }
```

---

## Auth

### `POST /auth/register`

Public. Creates an account with the `user` role (a `role` field in the body is ignored).

| Field | Rules |
| --- | --- |
| `name` | string, 2 to 80 chars |
| `email` | valid email, unique, stored lowercase |
| `password` | 8 to 72 chars, at least one letter and one number |

`201 Created`

```json
{
  "success": true,
  "message": "Account created",
  "data": {
    "user": { "_id": "665f...", "name": "Jane Doe", "email": "jane@example.com", "role": "user", "isActive": true, "createdAt": "...", "updatedAt": "..." },
    "token": "eyJhbGciOi..."
  }
}
```

Errors: `409` email already registered, `422` validation.

### `POST /auth/login`

Public. Body: `{ "email", "password" }`. Returns the same shape as register.

Errors: `401` invalid email or password (same message for both, to prevent account enumeration), `403` account deactivated.

### `POST /auth/logout`

Clears the auth cookie. `200`.

### `GET /auth/me`

Returns `{ "user": { ... } }` for the authenticated user.

---

## Tickets

### Ticket object

```json
{
  "_id": "6650a1...",
  "ticketNumber": "TCK-1004",
  "title": "Cannot download invoices",
  "description": "Clicking Download PDF opens a blank tab.",
  "category": "billing",
  "priority": "high",
  "status": "in_progress",
  "createdBy": { "_id": "665f...", "name": "John Carter", "email": "john@example.com", "role": "user" },
  "assignedTo": { "_id": "665e...", "name": "Asha Admin", "email": "admin@helpdesk.com", "role": "admin" },
  "commentCount": 2,
  "resolvedAt": null,
  "closedAt": null,
  "createdAt": "2026-11-27T10:15:00.000Z",
  "updatedAt": "2026-11-27T11:02:00.000Z"
}
```

### `GET /tickets`

Authenticated. Users only ever receive their own tickets; admins receive all.

| Query | Type | Description |
| --- | --- | --- |
| `page` | int ≥ 1 | Default `1` |
| `limit` | int 1 to 100 | Default `10` |
| `search` | string ≤ 100 | Case-insensitive match on title, description or ticket number |
| `status` | csv of statuses | e.g. `open,in_progress` |
| `priority` | csv of priorities | e.g. `high,urgent` |
| `category` | csv of categories | |
| `from`, `to` | ISO date | Created date range |
| `sortBy` | `createdAt` \| `updatedAt` \| `priority` \| `status` \| `title` \| `ticketNumber` | Default `createdAt`. `priority` sorts by severity |
| `order` | `asc` \| `desc` | Default `desc` |
| `assignedTo` | admin id \| `me` \| `unassigned` | Admin only |
| `createdBy` | user id | Admin only |

`200` with `data: Ticket[]` and pagination `meta`.

### `POST /tickets`

| Field | Rules |
| --- | --- |
| `title` | 5 to 150 chars |
| `description` | 10 to 5000 chars |
| `category` | optional, default `general` |
| `priority` | optional, default `medium` |

`status`, `createdBy` and other fields are ignored. Returns `201` with the ticket. Publishes `ticket.created`.

### `GET /tickets/:id`

Owner or admin. `404` if the ticket does not exist or belongs to another user.

### `PATCH /tickets/:id`

Body: any of `title`, `description`, `category`, `priority` (unknown fields return `422`).

- Owners may edit only while status is `open` (`403` otherwise).
- Admins may edit any ticket that is not `closed` (`409` for closed tickets). This is also how admins change priority.

Publishes `ticket.updated` with a `{ field: { from, to } }` diff when something actually changed.

### `PATCH /tickets/:id/status`

Admin only. Body: `{ "status": "resolved" }`. Invalid transitions return `400`. Sets `resolvedAt` / `closedAt`, clears them on reopen. Publishes `ticket.status_changed`, plus `ticket.resolved` when the new status is `resolved`.

### `PATCH /tickets/:id/assign`

Admin only. Body: `{ "assignedTo": "<adminId>" }` or `{ "assignedTo": null }`. The assignee must be an active admin (`400` otherwise). Publishes `ticket.assigned`.

### `DELETE /tickets/:id`

Owners may delete only `open` tickets; admins may delete any ticket. Deletes the ticket's comments and notifications; activity log entries are kept (with `ticket: null` and the `ticketNumber` preserved) as an audit trail. `204 No Content`. Publishes `ticket.deleted`.

### `GET /tickets/:id/activity`

Owner or admin. Up to 100 most recent activity entries:

```json
{
  "_id": "...",
  "event": "ticket.status_changed",
  "ticket": "6650a1...",
  "ticketNumber": "TCK-1004",
  "actor": { "_id": "...", "name": "Asha Admin", "role": "admin" },
  "message": "changed status from open to in progress",
  "metadata": { "from": "open", "to": "in_progress" },
  "createdAt": "..."
}
```

---

## Comments

### `GET /tickets/:id/comments`

Owner or admin. Comments in chronological order, with `author: { _id, name, role }`.

### `POST /tickets/:id/comments`

Owner or admin. Body: `{ "body": "..." }` (1 to 2000 chars after trimming). `409` if the ticket is closed. Returns `201` with the comment and publishes `comment.added`.

---

## Dashboard

### `GET /dashboard/stats`

Scoped to the caller's tickets for users, global for admins.

```json
{
  "total": 11,
  "byStatus": { "open": 5, "in_progress": 2, "resolved": 3, "closed": 1 },
  "byPriority": { "low": 3, "medium": 2, "high": 4, "urgent": 2 },
  "byCategory": { "technical": 2, "billing": 2, "account": 2, "feature_request": 2, "bug": 1, "general": 2 },
  "avgResolutionHours": 30.4,
  "unassignedOpen": 5,
  "urgentOpen": 2,
  "trend": [{ "date": "2026-11-14", "count": 1 }],
  "recentTickets": [ ],
  "userCount": 2,
  "recentActivity": [ ]
}
```

`trend` always contains the last 14 days (UTC), including days with zero tickets. `userCount` and `recentActivity` are admin-only.

---

## Notifications

Notifications are created by event listeners and expire after 90 days.

### `GET /notifications`

Query: `page`, `limit`, `unreadOnly=true|false`. `meta.unreadCount` is always the total unread count.

```json
{
  "_id": "...",
  "type": "ticket.resolved",
  "title": "Your ticket has been resolved",
  "message": "Asha Admin marked your ticket as resolved. ...",
  "ticket": { "_id": "...", "ticketNumber": "TCK-1004", "title": "..." },
  "read": false,
  "createdAt": "..."
}
```

### `PATCH /notifications/:id/read`

Marks one of the caller's notifications read. `404` for notifications belonging to someone else.

### `PATCH /notifications/read-all`

Returns `{ "updated": <count> }`.

### Who gets notified

| Event | In-app recipients | Email |
| --- | --- | --- |
| `ticket.created` | All active admins | Yes |
| `ticket.updated` | The other party (owner if an admin edited, assignee if the owner edited) | No |
| `ticket.status_changed` | Ticket owner (skipped for `resolved`, which has its own notification) | Yes |
| `ticket.resolved` | Ticket owner | Yes |
| `ticket.assigned` | New assignee | Yes |
| `ticket.deleted` | Ticket owner (if deleted by an admin) | Yes |
| `comment.added` | Owner commented: assignee, or all admins if unassigned. Admin commented: owner and assignee | Yes |

The actor never receives a notification for their own action.

---

## Admin

All endpoints require the `admin` role.

### `GET /admin/users`

Query: `page`, `limit`, `search` (name or email), `role`, `isActive`. Each user includes `ticketCount`.

### `GET /admin/users/admins`

Active admins (`_id`, `name`, `email`), used for the assignee dropdown.

### `PATCH /admin/users/:id`

Body: `{ "role": "admin" | "user" }` and/or `{ "isActive": true | false }`.

Rules: admins cannot change their own account; the last active admin cannot be demoted or deactivated; demoting or deactivating an admin unassigns their tickets.

### `GET /admin/activity`

Query: `page`, `limit`, `event` (one of the event names). System-wide audit log, newest first.
