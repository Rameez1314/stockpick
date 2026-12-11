# StockPick

Smart Inventory and Material Picking System – Software Engineering Project Work 2026.

StockPick is a browser-based application for a small manufacturing company. Staff can manage
materials, record incoming and outgoing stock, create production job orders and confirm the
picking of materials for those jobs. Stock is only changed through recorded transactions, so
the balance always matches the movement history.

> All data in this application is **demo data** (timber, screws, paint, …). It is not real business data.

| | |
|---|---|
| Repository | https://github.com/Rameez1314/stockpick |
| Jira project | StockPick-2026 (key `STK`) |
| Team | Rameez Haider (Scrum Master / Developer), Nehal Hasnayan (Project Manager) |

## Features

| Module | What it does | Jira |
|---|---|---|
| Materials | Add, edit, view and search materials (unique Material ID, unit, quantity, location, minimum level). Editing never changes the stock balance. | STK-6 – STK-8 |
| Stock Movements | Record IN / OUT movements. Rejects zero, negative or decimal quantities and OUT above available stock. Full history with filters. | STK-9 – STK-11 |
| Job Orders | Create jobs with unique Job IDs and one or more required materials. Add/remove material lines. Status: Planned, In Progress, Completed. | STK-12 – STK-14 |
| Material Picking | Picking list with storage location and available stock. Worker confirms each line manually. Stock is checked and deducted in one transaction; duplicates are prevented. | STK-15 – STK-17 |
| Dashboard & Reports | Summary cards, low-stock alerts, job status, recent movements, current stock. Stock, movement and job order reports with filters. | STK-18 – STK-20 |

### Business rules (simple by design)

- Quantities are whole numbers.
- A material is **low stock** when its available quantity is **at or below** its minimum stock level.
- Creating a material with an initial quantity records an `IN` movement ("Initial stock").
- **Picking rule:** each material line of a job order is picked **once, in full** (picked quantity
  must equal the required quantity). Partial picking is not supported.
- The first confirmed pick moves a *Planned* job to *In Progress*. A job can be set to *Completed*
  only when all its materials are picked. Completed jobs cannot be changed or picked.
- Duplicate protection: each confirmation carries a unique key. Repeating the same request returns
  the original result without deducting again, and the database allows only one picking record per
  job material line.

## Technology

| Part | Technology |
|---|---|
| Frontend | React 19 + Vite 8, plain CSS (JavaScript, no TypeScript) |
| Backend | Node.js + Express 5 REST API |
| Database | SQLite through Node's built-in `node:sqlite` module (no database server needed) |
| Tests | Node's built-in test runner (`node --test`) against the real API with an in-memory database |

See [docs/architecture.md](docs/architecture.md) and [docs/database-design.md](docs/database-design.md).

## Prerequisites

- **Node.js 22.13 or newer** (developed with Node.js v24.12.0, npm 11.6.2)
- Git

No database server, cloud account or paid service is required.

## Install and run (development)

```bash
git clone https://github.com/Rameez1314/stockpick.git
cd stockpick

# 1. Backend
cd backend
npm install
npm run seed        # creates backend/data/stockpick.db with demo data
npm start           # API on http://localhost:3001

# 2. Frontend (in a second terminal)
cd frontend
npm install
npm run dev         # open http://localhost:5173
```

The Vite dev server forwards `/api` requests to the backend on port 3001.

## Run as a single server (demo)

```bash
cd frontend && npm run build      # creates frontend/dist
cd ../backend && npm start        # open http://localhost:3001
```

When `frontend/dist` exists, the backend also serves the built web app.

## Database and demo data

- The database file is `backend/data/stockpick.db`. It is created automatically and is **not committed** to Git.
- `npm run seed` (in `backend/`) **resets** the database and loads demo data: 10 materials, stock
  movements and 3 job orders (one completed, one in progress, one planned that is short of oak boards
  to demonstrate the insufficient-stock check). Stop the server before seeding.
- Set the environment variable `STOCKPICK_DB` to use a different database file, and `PORT` to change the API port.

## Tests

```bash
cd backend
npm test
```

35 automated API tests cover the acceptance criteria of all 15 user stories. Results and the manual
browser walkthrough are documented in [docs/testing.md](docs/testing.md).

## Project structure

```text
stockpick/
  backend/
    src/
      app.js              Express app (routes, error handling, serves frontend build)
      server.js           Starts the server
      database/           schema.sql, connection + transaction helper, seed script
      routes/             HTTP endpoints (thin)
      services/           Business rules and validation
    test/                 API tests
  frontend/
    src/
      pages/              One page per navigation item
      components/         Forms, tables, badges, messages
      services/api.js     fetch wrapper for the REST API
      styles/app.css
  docs/                   Architecture, database design, testing, screenshots
```

## REST API overview

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/materials?search=` | List / search materials |
| POST | `/api/materials` | Create material |
| GET / PUT | `/api/materials/:id` | View / edit material details (not quantity) |
| GET | `/api/stock-movements?material_id=&type=&from=&to=` | Movement history |
| POST | `/api/stock-movements` | Record IN / OUT movement |
| GET / POST | `/api/job-orders` | List (`?status=`) / create job orders |
| GET | `/api/job-orders/:id` | Job details with picking list |
| POST | `/api/job-orders/:id/materials` | Add material line |
| DELETE | `/api/job-orders/:id/materials/:lineId` | Remove unpicked line |
| PATCH | `/api/job-orders/:id/status` | Change status |
| POST | `/api/picking/confirm` | Confirm picking of one line |
| GET | `/api/dashboard` | Dashboard data |

Errors are returned as `{ "error": "message" }` with status 400 (invalid input), 404 (not found) or 409 (conflict, e.g. duplicate ID or insufficient stock).

## Known limitations

- No user accounts or login (not required by the project brief).
- No partial picking; a line is picked in full or not at all.
- Single local SQLite database; intended for a demo, not multi-site production use.
- No barcode/RFID scanners, ERP integration or advanced analytics (out of scope).
- Movement date filters use UTC dates.
