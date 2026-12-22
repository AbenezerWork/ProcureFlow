# ProcureFlow

ProcureFlow is a multi-tenant procurement workflow platform. Teams raise purchase requests, route them through approval, source quotations from vendors through RFQs, compare bids side by side, award the winner, and keep a full audit timeline of every step.

The backend is a Go API (clean architecture, PostgreSQL, sqlc, pgx). The frontend is a Vite, React, TypeScript, and Tailwind app in `web/`.

> **Live demo:** [procureflow.abenezerw.dev](https://procureflow.abenezerw.dev)
> Sign in with any demo account below. Every demo account uses the password **`DemoPass123!`**.
> The demo API runs on a free tier and sleeps when idle, so the first request after a quiet period can take up to a minute.

A printable walkthrough with screenshots is in [`docs/ProcureFlow-Demo-Guide.pdf`](docs/ProcureFlow-Demo-Guide.pdf).

---

## Contents

- [Demo accounts](#demo-accounts)
- [Guided demo tour](#guided-demo-tour)
- [What the demo data contains](#what-the-demo-data-contains)
- [Features](#features)
- [Roles and permissions](#roles-and-permissions)
- [Procurement lifecycle](#procurement-lifecycle)
- [Architecture](#architecture)
- [Demo deployment](#demo-deployment)
- [Running locally](#running-locally)
- [Configuration](#configuration)
- [Database, migrations, and seeding](#database-migrations-and-seeding)
- [API documentation](#api-documentation)
- [Testing](#testing)
- [Project layout](#project-layout)
- [Further documentation](#further-documentation)
- [Known gaps](#known-gaps)

---

## Demo accounts

Password for every account: **`DemoPass123!`**

### ProcureFlow Demo Organization (main tenant)

| Email | Name | Role | Good for showing |
| --- | --- | --- | --- |
| `demo.owner@procureflow.test` | Olivia Owner | owner (also admin of Horizon Health) | Everything, plus switching between two organizations |
| `demo.admin@procureflow.test` | Amir Admin | admin | Members, invitations, settings |
| `demo.procurement@procureflow.test` | Priya Procurement | procurement officer (in both orgs) | Vendors, RFQs, quotations, comparison, awards |
| `demo.procurement.lead@procureflow.test` | Daniel Procurement Lead | procurement officer | Sourcing from a second officer's view |
| `demo.approver@procureflow.test` | Abel Approver | approver | Approval inbox: approve or reject requests |
| `demo.finance.approver@procureflow.test` | Clara Finance Approver | approver | Second approver; also has a pending invite to Horizon Health |
| `demo.requester@procureflow.test` | Ruth Requester | requester | Drafting and submitting requests |
| `demo.it.requester@procureflow.test` | Noah IT Requester | requester | IT requests; has a pending invite to Horizon Health |
| `demo.facilities.requester@procureflow.test` | Marta Facilities Requester | requester | Facilities requests |
| `demo.viewer@procureflow.test` | Victor Viewer | viewer | Read-only access |
| `demo.auditor@procureflow.test` | Ana Auditor | viewer (in both orgs) | Reviewing activity timelines |

Accounts for membership edge cases: `demo.invited@procureflow.test` (membership still invited), `demo.suspended@procureflow.test` (suspended), `demo.removed@procureflow.test` (removed), and `demo.inactive@procureflow.test` (user account deactivated, cannot sign in).

### Horizon Health Clinics (second tenant)

| Email | Name | Role |
| --- | --- | --- |
| `demo.horizon.owner@procureflow.test` | Hiwot Horizon Owner | owner |
| `demo.horizon.requester@procureflow.test` | Kebede Clinic Requester | requester |
| `demo.horizon.approver@procureflow.test` | Selam Medical Approver | approver |

Olivia (admin), Priya (procurement officer), and Ana (viewer) are members of both organizations.

---

## Guided demo tour

A ten-minute path that touches every major feature. Each step names the account to use.

1. **Dashboard** (`demo.owner`). Sign in and open the dashboard: draft requests, pending approvals, published and awarded RFQs, and active vendors. Use the organization switcher to flip between *ProcureFlow Demo Organization* and *Horizon Health Clinics* and notice the data is completely separate.
2. **Raise a request** (`demo.requester`). Open *Requests*. Ruth has requests in every state. Open the draft *Laptops for Q1 support hires*, add or edit a line item, and submit it.
3. **Approve or reject** (`demo.approver`). Open *Approvals*. Requests waiting for a decision appear here, including *Branch network upgrade* and *Backup generator maintenance*. Approve one with a comment and reject another.
4. **Source it** (`demo.procurement`). Open *RFQs* and create a new RFQ from the approved *Core switch replacement for HQ* request. Attach vendors such as *CloudCore Systems* and *Sheger Technology*, then publish.
5. **Compare bids.** Open *RFQ-2026-0098 Engineering laptops and docks* (evaluated) and choose *Comparison*. Prices from CloudCore Systems and Sheger Technology appear line by line with delivery times.
6. **Award.** On the same RFQ, award the CloudCore quotation with a reason. Then look at the finished awards on *RFQ-2026-0091*, *RFQ-2026-0085*, and *RFQ-2026-0088*.
7. **Quotation states.** *RFQ-2026-0102 HQ CCTV and access control* is still published, with one draft and two submitted quotations. *RFQ-2026-0104 Meeting room furniture* shows a rejected quotation and its reason.
8. **Audit trail** (`demo.auditor`). Open *Activity* and look up an entity, for example entity type `rfq` with the ID of RFQ-2026-0091 (`50000000-0000-4000-8000-000000000005`). The full history appears: created, vendors attached, published, closed, evaluated, awarded.
9. **Members and invitations** (`demo.admin`). Open *Members* to see active, invited, suspended, and removed memberships, and invite a new member.
10. **Accept an invitation** (`demo.it.requester`). Noah has a pending invitation to *Horizon Health Clinics*. Accept it and the second organization appears in his switcher.

---

## What the demo data contains

The seed is deterministic: every record has a fixed UUID, timestamps are relative to the time of seeding, and running it again resets demo records to their original state.

| Area | ProcureFlow Demo Organization | Horizon Health Clinics |
| --- | --- | --- |
| Users and memberships | 14 memberships: every role, plus invited, suspended, and removed states | 6 memberships |
| Pending invitations | 1 pending, 1 revoked | 2 pending (for Noah and Clara) |
| Vendors | 14 (13 active, 1 archived) across office supply, IT, furniture, security, electrical, catering, software, printing | 5 medical and lab suppliers |
| Procurement requests | 21: 3 draft, 4 submitted, 10 approved, 2 rejected, 2 cancelled, with 33 line items | 5: draft, submitted, 2 approved, rejected |
| RFQs | 9: draft, published, closed, 2 evaluated, 3 awarded, cancelled | 2: awarded, published |
| Quotations | 16 with priced line items: draft, submitted, rejected | 3 |
| Awards | 3 | 1 |
| Activity log | Full timelines for every organization, membership, vendor, request, RFQ, quotation, and award (256 events in total) | |

Highlights worth knowing:

- **RFQ-2026-0098 Engineering laptops and docks** is evaluated and ready to award live during a demo.
- **Core switch replacement for HQ** is approved and has no RFQ yet, ready for creating one from scratch.
- **RFQ-2026-0103 Catering for annual staff training** is closed with two submitted bids, ready to evaluate.
- **Sheger Technology** exists as a vendor in both tenants, showing that vendor records are isolated per organization.

---

## Features

- **Authentication:** register, sign in, refresh tokens with server-side sessions, sign out.
- **Organizations:** create and update organizations, switch between them, transfer ownership.
- **Members:** invite by email, accept invitations, change roles, suspend or remove members.
- **Vendors:** create, search, update, and archive suppliers with contact and tax details.
- **Procurement requests:** drafts with line items, submit, approve, reject, cancel, with decision comments.
- **Approval inbox:** submitted requests waiting for an approver.
- **RFQs:** create from an approved request (items are snapshotted), attach or remove vendors, publish, close, evaluate, cancel.
- **Quotations:** record vendor quotations with per-line pricing and delivery days, submit, reject with a reason.
- **Comparison:** side-by-side line pricing for all submitted quotations on an RFQ.
- **Awards:** award an evaluated RFQ to one submitted quotation, with a recorded reason.
- **Activity timeline:** every state change is written to an organization-scoped audit log.
- **Multi-tenancy:** every organization-scoped call is checked against the caller's membership and the `X-Tenant-ID` header.
- **API docs:** OpenAPI 3 spec and Swagger UI served by the API.

---

## Roles and permissions

| Capability | owner | admin | procurement_officer | approver | requester | viewer |
| --- | :-: | :-: | :-: | :-: | :-: | :-: |
| View organization data | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Manage organization, members, invitations | ✓ | ✓ | | | | |
| Transfer ownership | ✓ | | | | | |
| Create procurement requests | ✓ | ✓ | ✓ | ✓ | ✓ | |
| Edit or submit own draft requests | ✓ | ✓ | ✓ | ✓ | ✓ | |
| Manage anyone's requests | ✓ | ✓ | ✓ | | | |
| Approve or reject requests | ✓ | ✓ | | ✓ | | |
| Manage vendors, RFQs, quotations, awards | ✓ | ✓ | ✓ | | | |

Only active memberships grant access. Invited, suspended, and removed members cannot use the organization.

---

## Procurement lifecycle

```text
Procurement request   draft ──submit──▶ submitted ──approve──▶ approved
                        │                    └──reject───▶ rejected
                        └──cancel──▶ cancelled ◀──cancel── (submitted)

RFQ (from an approved request)
                      draft ──publish──▶ published ──close──▶ closed ──evaluate──▶ evaluated ──award──▶ awarded
                        └────────────── cancel (any open state) ──────────────▶ cancelled

Quotation (one per RFQ vendor)
                      draft ──submit──▶ submitted ──reject──▶ rejected
```

The database enforces these rules too: status and timestamp columns must agree (check constraints), an RFQ cannot be published without at least one item and one vendor, and an award requires an evaluated RFQ and a submitted quotation (triggers).

---

## Architecture

```text
 Browser
    │  https://procureflow.abenezerw.dev
    ▼
 Cloudflare Worker  (web/worker/index.js)
    ├── serves the built React app from Workers static assets
    └── forwards /api/* and /openapi.yaml ──▶ Go API on Render
                                                 │
                                                 ▼
                                          PostgreSQL on Neon
```

The Go service follows clean-architecture boundaries:

- `internal/domain`: entities, statuses, and business vocabulary
- `internal/application`: use cases and authorization rules per module (identity, organization, vendor, procurement, rfq, quotation, award, activitylog)
- `internal/interfaces`: HTTP router, handlers, middleware (request ID, auth, tenant context, observability), OpenAPI docs
- `internal/infrastructure`: configuration, JWT and password hashing, Postgres connection, migrations, sqlc queries, repositories, demo seed

Because the Worker serves the app and proxies the API on the same origin, the browser never makes cross-origin calls and no CORS setup is needed.

---

## Demo deployment

| Piece | Where | Notes |
| --- | --- | --- |
| Frontend | Cloudflare Workers, Worker `procureflow`, custom domain `procureflow.abenezerw.dev` | Configured in `web/wrangler.jsonc`. `API_ORIGIN` points at the Render API. |
| API | Render free web service `procureflow-api` (`https://procureflow-api-so78.onrender.com`) | Auto-deploys from `master`. Build: `go build ... ./cmd/api` and `./cmd/migrate`. Start: `./migrate up && ./api`. Sleeps after 15 minutes idle. |
| Database | Neon free Postgres project `procureflow` (Frankfurt) | Migrations run on every API start. Demo data is loaded with the seed command below. |

Deploying the frontend:

```bash
cd web
npm ci
npm run build
npx wrangler deploy
```

Resetting the live demo data (restores every demo record to its original state; records visitors created stay):

```bash
export AUTH_JWT_SECRET=any-long-value DB_HOST=<neon-host> DB_PORT=5432 \
       DB_USER=<neon-user> DB_PASSWORD=<neon-password> DB_NAME=procureflow DB_SSLMODE=require
go run ./cmd/migrate up -seed-demo
```

---

## Running locally

### With Docker Compose (API, Postgres, migrations, and demo data)

```bash
export AUTH_JWT_SECRET=replace-with-a-long-random-secret
export DB_USER=procureflow
export DB_PASSWORD=replace-with-a-strong-password
export DB_NAME=procureflow
docker compose up --build
```

This starts PostgreSQL on `localhost:5432`, runs a one-shot `migrate up -seed-demo` service, and then starts the API on `http://localhost:8080`.

### Without Docker

```bash
export AUTH_JWT_SECRET=replace-with-a-long-random-secret
export DB_USER=procureflow
export DB_PASSWORD=procureflow
export DB_NAME=procureflow
go run ./cmd/migrate up -seed-demo
go run ./cmd/api
```

Check it is up:

```bash
curl http://localhost:8080/healthz
```

### Frontend

```bash
cd web
npm install
npm run dev
```

The Vite dev server runs on `http://localhost:5173` and proxies `/api` and `/openapi.yaml` to `http://localhost:8080`. Set `VITE_API_BASE_URL` in `web/.env` only if the API lives somewhere else. Then sign in with any demo account.

---

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `AUTH_JWT_SECRET` | required | Signing secret for access tokens |
| `AUTH_JWT_ISSUER` | `procureflow-api` | JWT issuer |
| `AUTH_ACCESS_TOKEN_TTL` | `24h` | Access token lifetime |
| `AUTH_REFRESH_TOKEN_TTL` | `720h` | Refresh token lifetime |
| `DB_HOST` | `localhost` | Postgres host |
| `DB_PORT` | `5432` | Postgres port |
| `DB_USER` | required | Postgres user |
| `DB_PASSWORD` | required | Postgres password |
| `DB_NAME` | required | Postgres database |
| `DB_SSLMODE` | `disable` | Use `require` for Neon and other hosted Postgres |
| `APP_HTTP_ADDRESS` | `:8080` | Listen address |
| `APP_TENANT_HEADER` | `X-Tenant-ID` | Header carrying the selected organization ID |
| `APP_ENV` | `development` | Environment name reported by `/healthz` |
| `VITE_API_BASE_URL` (frontend) | empty (same origin) | API base URL for the web app |

The API refuses to start unless `AUTH_JWT_SECRET`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` are set explicitly.

---

## Database, migrations, and seeding

- Schema changes are raw SQL migrations in `db/migrations`, embedded into the binaries.
- Queries live in `db/queries` and are compiled to Go with `sqlc` into `internal/infrastructure/database/sqlc`.
- The runtime uses `pgx/v5` with transactions for multi-step workflows.

```bash
go run ./cmd/migrate up             # apply pending migrations
go run ./cmd/migrate version        # show the current schema version
go run ./cmd/migrate up -seed-demo  # apply migrations, then load or refresh demo data
sqlc generate                       # regenerate query code after editing db/queries
```

The API does not run migrations by itself; run them explicitly (the Render start command and Docker Compose both do).

The demo data lives in `internal/infrastructure/database/demo/seed.sql` and is embedded into the migrate binary. It only touches records with the fixed demo IDs and the `demo.*@procureflow.test` accounts, so it is safe to re-run.

Fixed tenant IDs:

- ProcureFlow Demo Organization: `10000000-0000-4000-8000-000000000001`
- Horizon Health Clinics: `10000000-0000-4000-8000-000000000002`

---

## API documentation

- OpenAPI spec: `/openapi.yaml` (live: [procureflow.abenezerw.dev/openapi.yaml](https://procureflow.abenezerw.dev/openapi.yaml))
- Swagger UI: `/swagger` (live: [procureflow-api-so78.onrender.com/swagger](https://procureflow-api-so78.onrender.com/swagger))
- Usage guide and authorization rules: [`docs/api-guide.md`](docs/api-guide.md)

Quick try with curl:

```bash
API=https://procureflow.abenezerw.dev
TOKEN=$(curl -s $API/api/v1/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"demo.procurement@procureflow.test","password":"DemoPass123!"}' | jq -r .access_token)
ORG=10000000-0000-4000-8000-000000000001

curl -s $API/api/v1/organizations/$ORG/rfqs/ -H "Authorization: Bearer $TOKEN" -H "X-Tenant-ID: $ORG" | jq '.rfqs[] | {reference_number, title, status}'
```

Generate TypeScript types for the frontend from the spec:

```bash
cd web
npm run generate:api
```

---

## Testing

```bash
go test ./...
```

Integration tests run against a real PostgreSQL and are guarded by the `integration` build tag:

```bash
docker run --rm -d --name procureflow-integration-test \
  -e POSTGRES_DB=procureflow_test -e POSTGRES_USER=procureflow -e POSTGRES_PASSWORD=procureflow \
  -p 55432:5432 postgres:18-alpine

PROCUREFLOW_TEST_DATABASE_URL='postgres://procureflow:procureflow@localhost:55432/procureflow_test?sslmode=disable' \
  go test -tags=integration ./internal/integration

docker stop procureflow-integration-test
```

The harness applies the embedded migrations, truncates domain tables between runs, and exercises the full request-to-award flow through real repositories and services.

Frontend checks:

```bash
cd web
npm run build
```

---

## Project layout

```text
.
├── cmd/
│   ├── api/                 # HTTP API entry point
│   └── migrate/             # migrations and demo seeding
├── db/
│   ├── migrations/          # raw SQL migrations (embedded)
│   └── queries/             # sqlc query definitions
├── docs/                    # guides, taxonomy, demo PDF
├── internal/
│   ├── domain/              # entities and statuses
│   ├── application/         # use cases and authorization
│   ├── interfaces/http/     # router, handlers, middleware, OpenAPI
│   ├── infrastructure/      # config, auth, database, demo seed
│   ├── bootstrap/           # dependency wiring
│   └── integration/         # Postgres-backed integration tests
├── web/                     # React frontend and Cloudflare Worker
├── Dockerfile
└── compose.yaml
```

---

## Further documentation

- [`docs/ProcureFlow-Demo-Guide.pdf`](docs/ProcureFlow-Demo-Guide.pdf): illustrated demo walkthrough
- [`docs/api-guide.md`](docs/api-guide.md): API routes and authorization rules
- [`docs/activity-log-taxonomy.md`](docs/activity-log-taxonomy.md): audit event vocabulary
- [`docs/phase1-foundation.md`](docs/phase1-foundation.md): product-to-backend mapping
- [`docs/implementation-pass-checklist.md`](docs/implementation-pass-checklist.md): implementation checklist
- [`web/README.md`](web/README.md): frontend structure

---

## Known gaps

- Handler, repository, and integration test coverage should be broadened before production use.
- Vendors do not have their own portal yet: procurement officers record quotations on their behalf.
- The free hosting tier sleeps when idle, so the first request after a pause is slow.
