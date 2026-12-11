# StockPick – Architecture

## Overview

StockPick is a small three-layer web application:

1. **Frontend** – a React single-page application (built with Vite) that runs in the browser.
2. **Backend** – a Node.js + Express REST API that holds all business rules and validation.
3. **Database** – a single SQLite file accessed with Node's built-in `node:sqlite` module.

The browser never talks to the database directly. Every change goes through the API, where it is
validated and written inside a database transaction.

```mermaid
flowchart LR
  User([Warehouse / production staff]) --> Browser

  subgraph Browser[Browser – React SPA]
    Pages[Pages<br/>Dashboard, Materials, Stock Movements,<br/>Job Orders, Material Picking, Reports]
    ApiClient[services/api.js<br/>fetch wrapper]
    Pages --> ApiClient
  end

  subgraph Server[Node.js – Express API]
    Routes[routes/*<br/>HTTP endpoints]
    Services[services/*<br/>business rules & validation]
    DbHelper[database/db.js<br/>connection + transaction helper]
    Routes --> Services --> DbHelper
  end

  ApiClient -- JSON over HTTP /api/* --> Routes
  DbHelper --> DB[(SQLite file<br/>backend/data/stockpick.db)]
```

## Modules and responsibilities

| Module | Backend (service / route) | Frontend (page) | Responsibility |
|---|---|---|---|
| Materials | `materialService.js`, `routes/materials.js` | `MaterialsPage` | Create, edit, search materials. Unique Material ID. Quantity is not editable here. |
| Stock | `stockService.js`, `routes/stockMovements.js` | `StockMovementsPage` | Record IN / OUT, keep history. `applyStockChange()` is the **only** function that changes a stock balance. |
| Job orders | `jobOrderService.js`, `routes/jobOrders.js` | `JobOrdersPage` | Jobs, required material lines, status. |
| Picking | `pickingService.js`, `routes/picking.js` | `PickingPage` | Validate and confirm picking, prevent duplicate deductions. |
| Dashboard & reports | `dashboardService.js`, `routes/dashboard.js` | `DashboardPage`, `ReportsPage` | Summary values, low-stock alerts and filtered tables, all read from saved data. |
| Shared | `validation.js`, `app.js` | `components/*`, `api.js` | Input validation, error responses, common UI parts. |

## Key design decisions

| Decision | Reason |
|---|---|
| SQLite via built-in `node:sqlite` | No database server or native compilation needed; the project runs with only Node.js installed. |
| All stock changes go through `applyStockChange()` | One place enforces "no negative stock" and always writes a history row together with the balance change. |
| Transactions (`BEGIN IMMEDIATE … COMMIT/ROLLBACK`) | Balance update and movement/picking records succeed or fail together. A failed validation leaves inventory unchanged. |
| Conditional update `… WHERE quantity_on_hand + delta >= 0` | The database itself refuses to go negative, in addition to the CHECK constraint. |
| Confirmation key + UNIQUE constraints for picking | Makes picking confirmation idempotent: retries and double clicks cannot deduct twice. |
| Thin routes, logic in services | Business rules are easy to read and test independently from HTTP. |
| Hash-based navigation, no router library | Fewer dependencies; still supports back/forward and bookmarks. |
| Backend serves the built frontend | One command / one URL for the live demo. |

## Picking confirmation flow

```mermaid
sequenceDiagram
  actor Worker
  participant UI as Picking page
  participant API as POST /api/picking/confirm
  participant DB as SQLite

  Worker->>UI: Enter quantity, tick "Picked from A-01", click Confirm
  UI->>UI: Reuse confirmation key for this line (or create one)
  UI->>API: line id, picked quantity, confirmation key
  API->>DB: BEGIN IMMEDIATE
  alt key already used for this line
    API-->>UI: 200 already_confirmed (no deduction)
  else line already picked / job completed / wrong quantity / insufficient stock
    API->>DB: ROLLBACK
    API-->>UI: 400 / 409 with message (stock unchanged)
  else valid
    API->>DB: UPDATE materials (deduct, never below 0)
    API->>DB: INSERT stock_movements (PICKING)
    API->>DB: INSERT picking_records (UNIQUE line + key)
    API->>DB: Planned job → In Progress
    API->>DB: COMMIT
    API-->>UI: 201 picking record + updated job
  end
```

## Technical environment

| Item | Version / tool |
|---|---|
| Node.js | v24.12.0 (minimum 22.13 for `node:sqlite`) |
| npm | 11.6.2 |
| Express | 5.3.0 |
| React / React DOM | 19.2.9 |
| Vite / @vitejs/plugin-react | 8.3.8 / 6.3.0 |
| Git / GitHub | 2.53.0, repository `Rameez1314/stockpick` |
| Editor | Visual Studio Code |
| OS used for development | Windows 11 |
