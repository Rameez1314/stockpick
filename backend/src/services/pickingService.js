import { transaction } from '../database/db.js';
import { applyStockChange } from './stockService.js';
import { getJobOrder } from './jobOrderService.js';
import {
  badRequest, conflict, notFound, positiveInteger, requireText, toId,
} from './validation.js';

// Picking rule (kept deliberately simple):
// each material line of a job order is picked once, for its full required
// quantity. Partial picking is not supported.
//
// Duplicate protection works on two levels:
//  1. The client sends a confirmation_key (UUID) that it reuses if the same
//     confirmation is retried or double-clicked. A repeated key returns the
//     original result instead of deducting again (idempotent).
//  2. picking_records.job_order_material_id is UNIQUE, so even a request with a
//     new key can never record or deduct the same line twice.
export function confirmPicking(db, input = {}) {
  const confirmationKey = requireText(input.confirmation_key, 'Confirmation key', 100);
  if (input.job_order_material_id === undefined) throw badRequest('Job order material line is required.');
  const lineId = toId(input.job_order_material_id);
  const pickedQuantity = positiveInteger(input.picked_quantity, 'Picked quantity');

  const result = transaction(db, () => {
    const previous = db.prepare('SELECT * FROM picking_records WHERE confirmation_key = ?').get(confirmationKey);
    if (previous) {
      if (previous.job_order_material_id !== lineId) throw conflict('Confirmation key was already used for another line.');
      return { record: previous, alreadyConfirmed: true };
    }

    const line = db.prepare(`
      SELECT jm.id, jm.job_order_id, jm.material_id, jm.required_quantity, j.job_code, j.status, m.material_code, m.unit
      FROM job_order_materials jm
      JOIN job_orders j ON j.id = jm.job_order_id
      JOIN materials m ON m.id = jm.material_id
      WHERE jm.id = ?`).get(lineId);
    if (!line) throw notFound('Job order material line not found.');
    if (line.status === 'Completed') throw conflict(`Job order ${line.job_code} is already completed.`);
    if (db.prepare('SELECT 1 FROM picking_records WHERE job_order_material_id = ?').get(line.id)) {
      throw conflict(`${line.material_code} has already been picked for job ${line.job_code}.`);
    }
    if (pickedQuantity !== line.required_quantity) {
      throw badRequest(`Picked quantity must equal the required quantity (${line.required_quantity} ${line.unit}).`);
    }

    // Throws (and rolls back everything) if stock is insufficient.
    applyStockChange(db, {
      materialId: line.material_id,
      movementType: 'PICKING',
      quantity: pickedQuantity,
      reference: `Job ${line.job_code}`,
    });
    const { lastInsertRowid } = db.prepare(`
      INSERT INTO picking_records (job_order_material_id, material_id, quantity, confirmation_key)
      VALUES (?, ?, ?, ?)`).run(line.id, line.material_id, pickedQuantity, confirmationKey);

    if (line.status === 'Planned') {
      db.prepare("UPDATE job_orders SET status = 'In Progress', updated_at = datetime('now') WHERE id = ?").run(line.job_order_id);
    }
    return { record: db.prepare('SELECT * FROM picking_records WHERE id = ?').get(lastInsertRowid), alreadyConfirmed: false };
  });

  const jobId = db.prepare('SELECT job_order_id FROM job_order_materials WHERE id = ?').get(result.record.job_order_material_id).job_order_id;
  return {
    already_confirmed: result.alreadyConfirmed,
    picking: result.record,
    job: getJobOrder(db, jobId),
  };
}
