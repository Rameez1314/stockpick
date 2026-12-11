# StockPick – Database Design

SQLite database with five tables. The full definition is in
[backend/src/database/schema.sql](../backend/src/database/schema.sql).
Foreign keys are enforced (`PRAGMA foreign_keys = ON`). All quantities are whole numbers.
Timestamps are stored in UTC.

## ER diagram

```mermaid
erDiagram
  MATERIALS ||--o{ STOCK_MOVEMENTS : "has history"
  MATERIALS ||--o{ JOB_ORDER_MATERIALS : "required in"
  JOB_ORDERS ||--o{ JOB_ORDER_MATERIALS : "requires"
  JOB_ORDER_MATERIALS ||--o| PICKING_RECORDS : "picked once"
  MATERIALS ||--o{ PICKING_RECORDS : "picked material"

  MATERIALS {
    int id PK
    text material_code UK "Material ID, case-insensitive"
    text name
    text unit
    int quantity_on_hand ">= 0"
    text storage_location
    int minimum_stock_level ">= 0"
    text created_at
    text updated_at
  }
  STOCK_MOVEMENTS {
    int id PK
    int material_id FK
    text movement_type "IN | OUT | PICKING"
    int quantity "> 0"
    text reference "optional note"
    text created_at
  }
  JOB_ORDERS {
    int id PK
    text job_code UK "Job ID, case-insensitive"
    text description
    text status "Planned | In Progress | Completed"
    text created_at
    text updated_at
  }
  JOB_ORDER_MATERIALS {
    int id PK
    int job_order_id FK
    int material_id FK
    int required_quantity "> 0"
  }
  PICKING_RECORDS {
    int id PK
    int job_order_material_id FK,UK
    int material_id FK
    int quantity "> 0"
    text confirmation_key UK
    text created_at
  }
```

## Tables

### materials
| Column | Type | Rules |
|---|---|---|
| id | INTEGER | Primary key |
| material_code | TEXT | Required, **unique** (case-insensitive) – the Material ID |
| name, unit, storage_location | TEXT | Required |
| quantity_on_hand | INTEGER | `CHECK (>= 0)`. Changed only by stock movements and picking |
| minimum_stock_level | INTEGER | `CHECK (>= 0)`. Low stock when `quantity_on_hand <= minimum_stock_level` |
| created_at, updated_at | TEXT | UTC timestamps |

### stock_movements
History of every change to a stock balance.
| Column | Type | Rules |
|---|---|---|
| id | INTEGER | Primary key |
| material_id | INTEGER | FK → materials |
| movement_type | TEXT | `IN`, `OUT` or `PICKING` |
| quantity | INTEGER | `CHECK (> 0)` – always positive; the type gives the direction |
| reference | TEXT | Optional (delivery note, "Job JOB-1001", "Initial stock") |
| created_at | TEXT | UTC timestamp |

### job_orders
| Column | Type | Rules |
|---|---|---|
| id | INTEGER | Primary key |
| job_code | TEXT | Required, **unique** (case-insensitive) – the Job ID |
| description | TEXT | Optional |
| status | TEXT | `Planned` (default), `In Progress`, `Completed` |
| created_at, updated_at | TEXT | UTC timestamps |

### job_order_materials
Required materials of a job order (many-to-many between job orders and materials).
| Column | Type | Rules |
|---|---|---|
| id | INTEGER | Primary key |
| job_order_id | INTEGER | FK → job_orders (`ON DELETE CASCADE`) |
| material_id | INTEGER | FK → materials |
| required_quantity | INTEGER | `CHECK (> 0)` |
| | | `UNIQUE (job_order_id, material_id)` – a material appears once per job |

### picking_records
Confirmed picks. One row per job material line.
| Column | Type | Rules |
|---|---|---|
| id | INTEGER | Primary key |
| job_order_material_id | INTEGER | FK → job_order_materials, **UNIQUE** – a line can be picked only once |
| material_id | INTEGER | FK → materials |
| quantity | INTEGER | `CHECK (> 0)` |
| confirmation_key | TEXT | **UNIQUE** – idempotency key sent by the client |
| created_at | TEXT | UTC timestamp |

## Consistency rules

1. **Stock never goes negative** – `CHECK (quantity_on_hand >= 0)` plus a conditional `UPDATE` that only
   succeeds when enough stock is available.
2. **Balance and history change together** – the balance update and the `stock_movements` /
   `picking_records` inserts run in one transaction. Any error rolls back all of them.
3. **No double deduction** – `picking_records.job_order_material_id` and `confirmation_key` are unique.
   A repeated confirmation with the same key returns the stored result; a new key for an already
   picked line is rejected.
4. **Material details vs. stock** – the edit endpoint does not accept a quantity; only movements and
   picking change `quantity_on_hand`.
