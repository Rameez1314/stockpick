-- StockPick database schema (SQLite)
-- All quantities are whole numbers (pcs, boxes, cans, ...).

CREATE TABLE IF NOT EXISTS materials (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  material_code       TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  name                TEXT    NOT NULL,
  unit                TEXT    NOT NULL,
  quantity_on_hand    INTEGER NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
  storage_location    TEXT    NOT NULL,
  minimum_stock_level INTEGER NOT NULL DEFAULT 0 CHECK (minimum_stock_level >= 0),
  created_at          TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at          TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS stock_movements (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  material_id   INTEGER NOT NULL REFERENCES materials(id),
  movement_type TEXT    NOT NULL CHECK (movement_type IN ('IN', 'OUT', 'PICKING')),
  quantity      INTEGER NOT NULL CHECK (quantity > 0),
  reference     TEXT,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS job_orders (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  job_code    TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  description TEXT,
  status      TEXT    NOT NULL DEFAULT 'Planned'
              CHECK (status IN ('Planned', 'In Progress', 'Completed')),
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS job_order_materials (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  job_order_id      INTEGER NOT NULL REFERENCES job_orders(id) ON DELETE CASCADE,
  material_id       INTEGER NOT NULL REFERENCES materials(id),
  required_quantity INTEGER NOT NULL CHECK (required_quantity > 0),
  UNIQUE (job_order_id, material_id)
);

-- One picking record per job order material line. The UNIQUE constraints are
-- the database-level guarantee that a line can never be deducted twice.
CREATE TABLE IF NOT EXISTS picking_records (
  id                     INTEGER PRIMARY KEY AUTOINCREMENT,
  job_order_material_id  INTEGER NOT NULL UNIQUE REFERENCES job_order_materials(id),
  material_id            INTEGER NOT NULL REFERENCES materials(id),
  quantity               INTEGER NOT NULL CHECK (quantity > 0),
  confirmation_key       TEXT    NOT NULL UNIQUE,
  created_at             TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_movements_material ON stock_movements(material_id);
CREATE INDEX IF NOT EXISTS idx_job_materials_job ON job_order_materials(job_order_id);
