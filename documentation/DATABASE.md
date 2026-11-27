# Database Design

MongoDB 7 with Mongoose 9. Schemas live in [`backend/src/models`](../backend/src/models).

## Why MongoDB

- Tickets, comments, activity entries and notifications are self-contained documents with few cross-document transactions.
- The schema evolves easily (for example adding `metadata` to activity logs) without migrations.
- The aggregation pipeline handles the dashboard statistics in a single round trip (`$facet`).
- Mongoose provides schema validation, hooks, population and index management.

PostgreSQL would have been an equally valid choice; the trade-offs are discussed at the end.

## Entity relationships

```
┌────────────┐        ┌──────────────────┐        ┌────────────┐
│   User     │1      *│     Ticket       │1      *│  Comment   │
│────────────│◀───────│──────────────────│───────▶│────────────│
│ _id        │createdBy ticketNumber (U) │        │ ticket  ───┼─▶ Ticket
│ name       │        │ title            │        │ author  ───┼─▶ User
│ email (U)  │◀───────│ description      │        │ body       │
│ password*  │assignedTo category        │        └────────────┘
│ role       │        │ priority         │
│ isActive   │        │ priorityRank     │        ┌──────────────┐
│ lastLoginAt│        │ status           │1      *│ ActivityLog  │
└────────────┘        │ commentCount     │───────▶│──────────────│
      │1              │ resolvedAt       │        │ event        │
      │               │ closedAt         │        │ ticket (null │
      │*              └──────────────────┘        │  if deleted) │
┌──────────────┐               │1               │ ticketNumber │
│ Notification │*              │                │ actor ───────┼─▶ User
│──────────────│◀──────────────┘                │ message      │
│ recipient ───┼─▶ User                         │ metadata     │
│ ticket       │                                └──────────────┘
│ type, title  │
│ message      │       ┌─────────────┐
│ read         │       │  Counter    │  _id: "ticket", seq: 11
└──────────────┘       └─────────────┘

(U) unique index   * password has select: false
```

## Collections

### `users`

| Field | Type | Notes |
| --- | --- | --- |
| `name` | String | Required, 2 to 80 chars, trimmed |
| `email` | String | Required, **unique**, lowercased, trimmed |
| `password` | String | bcrypt hash (12 rounds), `select: false`, removed by `toJSON` |
| `role` | String | `user` \| `admin`, default `user`, indexed |
| `isActive` | Boolean | Default `true`; deactivated users cannot log in and existing tokens stop working |
| `lastLoginAt` | Date | Updated on login |
| `createdAt`, `updatedAt` | Date | Mongoose timestamps |

Indexes: `{ email: 1 }` unique, `{ role: 1 }`.

### `tickets`

| Field | Type | Notes |
| --- | --- | --- |
| `ticketNumber` | String | **Unique**, human-readable `TCK-1001`, generated from `counters` in a `pre('validate')` hook |
| `title` | String | 5 to 150 chars |
| `description` | String | 10 to 5000 chars |
| `category` | String | Enum, default `general` |
| `priority` | String | Enum, default `medium` |
| `priorityRank` | Number | 1 to 4 mirror of `priority` for severity sorting, maintained by a `pre('save')` hook, hidden from JSON |
| `status` | String | Enum, default `open` |
| `createdBy` | ObjectId → User | Required, the ticket owner |
| `assignedTo` | ObjectId → User | Admin handling the ticket, `null` when unassigned |
| `commentCount` | Number | Denormalized counter incremented with `$inc` when a comment is added |
| `resolvedAt` | Date | Set when status becomes `resolved` (or `closed` without resolving first), cleared on reopen |
| `closedAt` | Date | Set when status becomes `closed`, cleared on reopen |
| `createdAt`, `updatedAt` | Date | Timestamps |

Indexes:

| Index | Serves |
| --- | --- |
| `{ ticketNumber: 1 }` unique | Integrity, lookup by number |
| `{ createdBy: 1, createdAt: -1 }` | "My tickets" list (always filtered by owner), user dashboard |
| `{ status: 1, priorityRank: -1, createdAt: -1 }` | Admin queue: filter by status, sort by severity then age |
| `{ assignedTo: 1, status: 1 }` | "Assigned to me" / "Unassigned" filters, unassigned-open KPI |
| `{ createdAt: -1 }` | Default admin listing and the 14-day trend aggregation |

### `comments`

| Field | Type | Notes |
| --- | --- | --- |
| `ticket` | ObjectId → Ticket | Required |
| `author` | ObjectId → User | Required; the author's role decides whether it is shown as a support response |
| `body` | String | 1 to 2000 chars |
| `createdAt`, `updatedAt` | Date | |

Index: `{ ticket: 1, createdAt: 1 }`, which returns a thread in order straight from the index.

### `activitylogs`

| Field | Type | Notes |
| --- | --- | --- |
| `event` | String | e.g. `ticket.status_changed` |
| `ticket` | ObjectId → Ticket | Set to `null` when the ticket is deleted |
| `ticketNumber` | String | Kept so the log stays readable after deletion |
| `actor` | ObjectId → User | Who performed the action |
| `message` | String | Pre-rendered human-readable description |
| `metadata` | Mixed | Event-specific details (`{ from, to }`, field diffs, assignee) |
| `createdAt` | Date | Append-only: no `updatedAt` |

Indexes: `{ ticket: 1, createdAt: -1 }` for ticket timelines, `{ createdAt: -1 }` for the global feed.

### `notifications`

| Field | Type | Notes |
| --- | --- | --- |
| `recipient` | ObjectId → User | Required |
| `ticket` | ObjectId → Ticket | Link target |
| `type` | String | Event name |
| `title`, `message` | String | Display text |
| `read` | Boolean | Default `false` |
| `createdAt` | Date | |

Indexes: `{ recipient: 1, read: 1, createdAt: -1 }` (unread badge and list), `{ createdAt: 1 }` with `expireAfterSeconds` = 90 days (**TTL**, MongoDB deletes old notifications automatically).

### `counters`

`{ _id: "ticket", seq: <number> }`. `Counter.next('ticket')` runs `findOneAndUpdate({ _id }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' })`, which is atomic, so concurrent ticket creation never produces duplicate numbers.

## Design decisions

### Referencing vs embedding

Comments, activity entries and notifications are **separate collections referenced by id** rather than arrays embedded in the ticket:

- They grow without bound; embedding risks the 16 MB document limit and makes every ticket read heavier.
- They are read independently (the list page never needs comments; the notification bell never needs tickets).
- Appending is a cheap insert instead of rewriting a growing ticket document.

User info is **referenced and populated** (`name email role`) instead of copied, so renaming a user is reflected everywhere.

### Denormalization where it pays off

- `commentCount` lets the ticket list show counts without a `$lookup` or count query per row.
- `priorityRank` makes sorting by priority correct (urgent > high > medium > low) and index-backed; sorting the string field would be alphabetical.
- `ticketNumber` in activity logs keeps the audit trail readable after the ticket is deleted.

### Deletion strategy

Deleting a ticket hard-deletes its comments and notifications (meaningless without the ticket) but **keeps activity logs**, nulling the `ticket` reference. This preserves an audit trail of who deleted what and when. A production system could switch to soft deletes (`deletedAt`) if tickets need to be restorable.

### Validation in two places

Requests are validated with Zod before reaching the database (clear 422 errors, type coercion, stripping unknown fields). Mongoose schemas repeat the essential constraints (required, enums, lengths) as a last line of defence for any code path that bypasses the HTTP layer, such as the seed script.

### Search

Search uses an escaped, case-insensitive regex over `title`, `description` and `ticketNumber`. It supports partial matches (`invo` finds "invoice") and searching by ticket number, which a MongoDB `$text` index does not. Because the regex is not prefix-anchored it cannot use an index, which is fine at helpdesk scale and always combined with the indexed owner/status filters. At larger scale the next step is MongoDB Atlas Search or a text index with a dedicated search box.

### Pagination

Offset pagination (`skip` / `limit`) with a total count is used because the UI needs page numbers and totals. Results are sorted with `_id` as a tie-breaker so pages are stable. For very large collections, cursor-based pagination (`createdAt` + `_id` > last seen) would avoid the cost of large skips.

### MongoDB vs PostgreSQL

| Consideration | MongoDB (chosen) | PostgreSQL |
| --- | --- | --- |
| Schema flexibility | Activity `metadata` is naturally schemaless | Would use `JSONB` |
| Relationships | References + `populate` | Foreign keys with real referential integrity |
| Multi-document consistency | Transactions need a replica set | Native ACID transactions |
| Aggregations | `$facet` computes all dashboard stats in one query | `GROUP BY` / `FILTER` clauses, equally capable |
| Operational | Free Atlas tier, easy to start | Free tiers available too |

The data here is relational but simple, and the critical write paths are single-document operations (atomic counter, `$inc` on comment count), so MongoDB's lack of foreign keys is handled in the service layer.
