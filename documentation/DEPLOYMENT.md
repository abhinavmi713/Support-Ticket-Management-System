# Deployment Guide

The application ships as **one Docker image**: the Express API serves the built React app, so a deployment is a single web service plus a MongoDB database.

## Environment variables

| Variable | Required | Example | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | Yes | `production` | Enables secure cookies, hides stack traces |
| `PORT` | No | `5000` | Port to listen on (most platforms inject this) |
| `MONGODB_URI` | Yes | `mongodb+srv://user:pass@cluster.mongodb.net/helpdesk` | MongoDB connection string |
| `JWT_SECRET` | Yes | 64+ random characters | Signing key; must be at least 32 characters in production |
| `JWT_EXPIRES_IN` | No | `1d` | Token lifetime |
| `CLIENT_ORIGIN` | No* | `https://helpdesk.example.com` | Extra comma-separated browser origins allowed by CORS |
| `APP_URL` | No* | `https://helpdesk.example.com` | Public URL used for links in emails |
| `COOKIE_SECURE` | No | `true` | Defaults to `true` in production; set `false` only for plain-HTTP setups |
| `SEED_DEMO_DATA` | No | `true` | On startup, creates the README demo accounts and tickets if the database has no tickets |
| `ADMIN_NAME` | No | `System Admin` | First admin's display name |
| `ADMIN_EMAIL` | No** | `admin@yourcompany.com` | First admin, created on startup if it does not exist |
| `ADMIN_PASSWORD` | No** | strong password | First admin's password |
| `EMAIL_ENABLED` | No | `true` | Set `false` to disable email entirely |
| `SMTP_HOST` | No | `smtp.sendgrid.net` | Without it, emails are rendered and logged but not sent |
| `SMTP_PORT` | No | `587` | |
| `SMTP_SECURE` | No | `false` | `true` for port 465 |
| `SMTP_USER`, `SMTP_PASS` | No | | SMTP credentials |
| `MAIL_FROM` | No | `HelpDesk <support@yourcompany.com>` | Sender address |

\* On Render both default to `RENDER_EXTERNAL_URL`, which Render sets automatically. Set them for custom domains or other platforms.

\*\* You need either `SEED_DEMO_DATA=true` (demo admin `admin@helpdesk.com`) or `ADMIN_EMAIL` + `ADMIN_PASSWORD` so there is an admin to log in with. For a real (non-demo) deployment use the `ADMIN_*` variables and leave seeding off. Additional admins can be promoted from the Users page.

Generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## Option A: Render + MongoDB Atlas (used for the live demo)

### 1. Create the database (MongoDB Atlas)

1. Create a free **M0** cluster at <https://cloud.mongodb.com>.
2. **Database Access** → add a database user with a strong password (role: read and write to any database).
3. **Network Access** → add `0.0.0.0/0` (Render's outbound IPs are not static on the free plan).
4. **Connect → Drivers** → copy the connection string and add the database name, e.g.
   `mongodb+srv://helpdesk:<password>@cluster0.xxxxx.mongodb.net/helpdesk?retryWrites=true&w=majority`

### 2. Deploy the web service (Render)

1. Push the repository to GitHub.
2. In Render: **New → Blueprint**, select the repository. Render reads [`render.yaml`](../render.yaml) and creates a Docker web service with a health check on `/api/health`, a generated `JWT_SECRET`, and `SEED_DEMO_DATA=true`.
3. Paste the Atlas connection string into `MONGODB_URI` (the only value the blueprint asks for).
4. Deploy. On first boot the demo accounts and tickets from the README are created automatically.

Alternatively choose **New → Web Service → Docker** and enter the same variables manually.

### 3. Resetting demo data

The free plan has no shell. To start over, delete the database's collections in Atlas (**Browse Collections**) and restart the service; the empty database is seeded again. Locally, `npm run seed` (or `node src/scripts/seed.js --reset` inside the container) does the same.

### 4. (Optional) Real email delivery

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM` using any SMTP provider (SendGrid, Brevo, Mailgun, Amazon SES, or a Gmail app password for testing).

> The free Render plan sleeps after 15 minutes of inactivity; the first request afterwards takes about 30 to 60 seconds while the container starts.

## Option B: Railway

1. **New Project → Deploy from GitHub repo**; Railway detects the `Dockerfile`.
2. Add a **MongoDB** plugin (or use Atlas) and reference its URL as `MONGODB_URI`.
3. Add the remaining variables and generate a public domain; use it for `CLIENT_ORIGIN` and `APP_URL`.

## Option C: Any VM with Docker

```bash
git clone <repo> && cd Support-Ticket-Management-System
export JWT_SECRET=$(openssl rand -hex 48) ADMIN_EMAIL=admin@yourcompany.com ADMIN_PASSWORD='change-me'
docker compose up -d --build
```

Put a reverse proxy with TLS (Caddy, nginx + Let's Encrypt) in front of port 5000, update `CLIENT_ORIGIN`, `APP_URL` and `COOKIE_SECURE=true` in `docker-compose.yml`, and replace Mailpit with a real SMTP provider.

## Post-deployment checklist

- [ ] `GET /api/health` returns `{"status":"ok","database":"connected"}`
- [ ] Log in as the admin and change the bootstrap password policy as needed
- [ ] Register a user, create a ticket, and confirm the admin sees a notification
- [ ] Response headers include `strict-transport-security` and `x-content-type-options`
- [ ] Auth cookie is `HttpOnly; Secure; SameSite=Lax`
- [ ] MongoDB Atlas backups are enabled for anything beyond a demo

## Production considerations

- **Scaling out**: the API is stateless (JWT), so multiple instances work behind a load balancer. The in-process event bus would then deliver events only within the instance that handled the request, which is fine for activity logs and notifications written to the shared database; for cross-instance consumers, replace it with a queue (BullMQ on Redis, RabbitMQ, or SQS) without changing the services, since they only call `eventBus.publish`.
- **Rate limiting** uses in-memory counters per instance; use a Redis store (`rate-limit-redis`) when running several instances.
- **Email** is sent asynchronously from a listener; moving it to a job queue adds retries and back-off.
- **Observability**: request logs go to stdout in Apache combined format; ship them to the platform's log drain and add an uptime check on `/api/health`.
