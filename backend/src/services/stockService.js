import { transaction } from '../database/db.js';
import {
  badRequest, conflict, notFound, optionalText, positiveInteger, toId,
} from './validation.js';

const MOVEMENT_TYPES = ['IN', 'OUT', 'PICKING'];

// Changes a material's balance by `delta` and writes the matching history row.
// Must be called inside a transaction. The conditional UPDATE refuses to go
// below zero, so stock can never become negative even under concurrent requests.
export function applyStockChange(db, { materialId, movementType, quantity, reference }) {
  const material = db.prepare('SELECT id, material_code, quantity_on_hand, unit FROM materials WHERE id = ?').get(materialId);
  if (!material) throw notFound('Material not found.');

  const delta = movementType === 'IN' ? quantity : -quantity;
  const { changes } = db.prepare(`
    UPDATE materials SET quantity_on_hand = quantity_on_hand + ?, updated_at = datetime('now')
    WHERE id = ? AND quantity_on_hand + ? >= 0`).run(delta, materialId, delta);
  if (changes === 0) {
    throw conflict(`Insufficient stock for ${material.material_code}: requested ${quantity} ${material.unit}, available ${material.quantity_on_hand} ${material.unit}.`);
  }

  const { lastInsertRowid } = db.prepare(`
    INSERT INTO stock_movements (material_id, movement_type, quantity, reference) VALUES (?, ?, ?, ?)`)
    .run(materialId, movementType, quantity, reference);
  return lastInsertRowid;
}

const SELECT_MOVEMENT = `
  SELECT sm.id, sm.material_id, m.material_code, m.name AS material_name, m.unit,
         sm.movement_type, sm.quantity, sm.reference, sm.created_at
  FROM stock_movements sm JOIN materials m ON m.id = sm.material_id`;

// Records a manual IN (receiving) or OUT (issue) movement.
export function recordMovement(db, input = {}) {
  const movementType = typeof input.movement_type === 'string' ? input.movement_type.toUpperCase() : '';
  if (!['IN', 'OUT'].includes(movementType)) throw badRequest('Movement type must be IN or OUT.');
  if (input.material_id === undefined || input.material_id === '') throw badRequest('Material is required.');
  const quantity = positiveInteger(input.quantity, 'Quantity');
  const reference = optionalText(input.reference, 'Reference', 100);

  const id = transaction(db, () => applyStockChange(db, {
    materialId: toId(input.material_id), movementType, quantity, reference,
  }));
  return db.prepare(`${SELECT_MOVEMENT} WHERE sm.id = ?`).get(id);
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Optional filters: material_id, type, from / to (YYYY-MM-DD, inclusive, UTC dates).
export function listMovements(db, {
  material_id: materialId, type, from, to, limit,
} = {}) {
  const where = [];
  const params = [];
  if (materialId) { where.push('sm.material_id = ?'); params.push(toId(materialId)); }
  if (type) {
    const movementType = String(type).toUpperCase();
    if (!MOVEMENT_TYPES.includes(movementType)) throw badRequest('Unknown movement type.');
    where.push('sm.movement_type = ?');
    params.push(movementType);
  }
  for (const [value, operator, label] of [[from, '>=', 'From date'], [to, '<=', 'To date']]) {
    if (!value) continue;
    if (!DATE_PATTERN.test(value)) throw badRequest(`${label} must be in YYYY-MM-DD format.`);
    where.push(`date(sm.created_at) ${operator} ?`);
    params.push(value);
  }
  const max = Math.min(Math.max(toId(limit) || 500, 1), 500);
  const sql = `${SELECT_MOVEMENT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
               ORDER BY sm.created_at DESC, sm.id DESC LIMIT ${max}`;
  return db.prepare(sql).all(...params);
}
