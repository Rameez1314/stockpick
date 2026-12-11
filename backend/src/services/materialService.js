import { transaction } from '../database/db.js';
import {
  conflict, notFound, requireText, nonNegativeInteger, toId,
} from './validation.js';

const SELECT_MATERIAL = `
  SELECT id, material_code, name, unit, quantity_on_hand, storage_location,
         minimum_stock_level, created_at, updated_at,
         quantity_on_hand <= minimum_stock_level AS is_low_stock
  FROM materials`;

function toMaterial(row) {
  return row && { ...row, is_low_stock: Boolean(row.is_low_stock) };
}

export function listMaterials(db, { search } = {}) {
  const term = typeof search === 'string' ? search.trim() : '';
  const rows = term
    ? db.prepare(`${SELECT_MATERIAL} WHERE material_code LIKE ? OR name LIKE ? ORDER BY material_code`)
      .all(`%${term}%`, `%${term}%`)
    : db.prepare(`${SELECT_MATERIAL} ORDER BY material_code`).all();
  return rows.map(toMaterial);
}

export function getMaterial(db, id) {
  const material = toMaterial(db.prepare(`${SELECT_MATERIAL} WHERE id = ?`).get(toId(id)));
  if (!material) throw notFound('Material not found.');
  return material;
}

function readDetails(input) {
  return {
    name: requireText(input.name, 'Name'),
    unit: requireText(input.unit, 'Unit', 20),
    storage_location: requireText(input.storage_location, 'Storage location', 50),
    minimum_stock_level: nonNegativeInteger(input.minimum_stock_level ?? 0, 'Minimum stock level'),
  };
}

// Creates a material. An initial quantity is recorded as an IN movement so
// that every unit of stock is traceable in the movement history.
export function createMaterial(db, input = {}) {
  const code = requireText(input.material_code, 'Material ID', 30);
  const details = readDetails(input);
  const initialQuantity = nonNegativeInteger(input.quantity_on_hand ?? 0, 'Initial quantity');

  return transaction(db, () => {
    if (db.prepare('SELECT 1 FROM materials WHERE material_code = ?').get(code)) {
      throw conflict(`Material ID "${code}" already exists.`);
    }
    const { lastInsertRowid } = db.prepare(`
      INSERT INTO materials (material_code, name, unit, quantity_on_hand, storage_location, minimum_stock_level)
      VALUES (?, ?, ?, ?, ?, ?)`)
      .run(code, details.name, details.unit, initialQuantity, details.storage_location, details.minimum_stock_level);
    if (initialQuantity > 0) {
      db.prepare(`INSERT INTO stock_movements (material_id, movement_type, quantity, reference)
                  VALUES (?, 'IN', ?, 'Initial stock')`).run(lastInsertRowid, initialQuantity);
    }
    return getMaterial(db, lastInsertRowid);
  });
}

// Updates descriptive fields only. Stock quantity is deliberately not editable
// here; it changes only through stock movements and picking.
export function updateMaterial(db, id, input = {}) {
  const existing = getMaterial(db, id);
  const code = requireText(input.material_code ?? existing.material_code, 'Material ID', 30);
  const details = readDetails({ ...existing, ...input });

  const duplicate = db.prepare('SELECT 1 FROM materials WHERE material_code = ? AND id <> ?').get(code, existing.id);
  if (duplicate) throw conflict(`Material ID "${code}" already exists.`);

  db.prepare(`
    UPDATE materials
    SET material_code = ?, name = ?, unit = ?, storage_location = ?, minimum_stock_level = ?,
        updated_at = datetime('now')
    WHERE id = ?`)
    .run(code, details.name, details.unit, details.storage_location, details.minimum_stock_level, existing.id);
  return getMaterial(db, existing.id);
}
