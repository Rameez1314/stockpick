import { transaction } from '../database/db.js';
import {
  badRequest, conflict, notFound, optionalText, positiveInteger, requireText, toId,
} from './validation.js';

export const JOB_STATUSES = ['Planned', 'In Progress', 'Completed'];

const SELECT_JOB = `
  SELECT j.id, j.job_code, j.description, j.status, j.created_at, j.updated_at,
         COUNT(jm.id) AS line_count,
         COUNT(pr.id) AS picked_count
  FROM job_orders j
  LEFT JOIN job_order_materials jm ON jm.job_order_id = j.id
  LEFT JOIN picking_records pr ON pr.job_order_material_id = jm.id`;

// Each line also carries the live stock level and whether it was already picked,
// which is exactly what the picking screen needs.
const SELECT_LINES = `
  SELECT jm.id, jm.material_id, m.material_code, m.name AS material_name, m.unit,
         m.storage_location, m.quantity_on_hand, jm.required_quantity,
         pr.id IS NOT NULL AS picked, pr.quantity AS picked_quantity, pr.created_at AS picked_at
  FROM job_order_materials jm
  JOIN materials m ON m.id = jm.material_id
  LEFT JOIN picking_records pr ON pr.job_order_material_id = jm.id
  WHERE jm.job_order_id = ?
  ORDER BY jm.id`;

function toLine(row) {
  return {
    ...row,
    picked: Boolean(row.picked),
    enough_stock: row.quantity_on_hand >= row.required_quantity,
  };
}

export function listJobOrders(db, { status } = {}) {
  if (status && !JOB_STATUSES.includes(status)) throw badRequest('Unknown job status.');
  const sql = `${SELECT_JOB} ${status ? 'WHERE j.status = ?' : ''} GROUP BY j.id ORDER BY j.created_at DESC, j.id DESC`;
  return db.prepare(sql).all(...(status ? [status] : []));
}

export function getJobOrder(db, id) {
  const job = db.prepare(`${SELECT_JOB} WHERE j.id = ? GROUP BY j.id`).get(toId(id));
  if (!job) throw notFound('Job order not found.');
  return { ...job, materials: db.prepare(SELECT_LINES).all(job.id).map(toLine) };
}

function insertLine(db, jobId, input) {
  if (input?.material_id === undefined || input.material_id === '') throw badRequest('Material is required.');
  const materialId = toId(input.material_id);
  const requiredQuantity = positiveInteger(input.required_quantity, 'Required quantity');
  const material = db.prepare('SELECT material_code FROM materials WHERE id = ?').get(materialId);
  if (!material) throw notFound('Material not found.');
  if (db.prepare('SELECT 1 FROM job_order_materials WHERE job_order_id = ? AND material_id = ?').get(jobId, materialId)) {
    throw conflict(`${material.material_code} is already on this job order.`);
  }
  db.prepare('INSERT INTO job_order_materials (job_order_id, material_id, required_quantity) VALUES (?, ?, ?)')
    .run(jobId, materialId, requiredQuantity);
}

// Creates a job order, optionally with its required materials, all-or-nothing.
export function createJobOrder(db, input = {}) {
  const code = requireText(input.job_code, 'Job ID', 30);
  const description = optionalText(input.description, 'Description');
  const lines = input.materials ?? [];
  if (!Array.isArray(lines)) throw badRequest('Materials must be a list.');

  const id = transaction(db, () => {
    if (db.prepare('SELECT 1 FROM job_orders WHERE job_code = ?').get(code)) {
      throw conflict(`Job ID "${code}" already exists.`);
    }
    const { lastInsertRowid } = db.prepare('INSERT INTO job_orders (job_code, description) VALUES (?, ?)').run(code, description);
    lines.forEach((line) => insertLine(db, lastInsertRowid, line));
    return lastInsertRowid;
  });
  return getJobOrder(db, id);
}

function requireOpenJob(db, id) {
  const job = getJobOrder(db, id);
  if (job.status === 'Completed') throw conflict('Job order is completed and can no longer be changed.');
  return job;
}

export function addJobMaterial(db, jobId, input = {}) {
  const job = requireOpenJob(db, jobId);
  transaction(db, () => insertLine(db, job.id, input));
  return getJobOrder(db, job.id);
}

export function removeJobMaterial(db, jobId, lineId) {
  const job = requireOpenJob(db, jobId);
  const line = job.materials.find((l) => l.id === toId(lineId));
  if (!line) throw notFound('Material line not found on this job order.');
  if (line.picked) throw conflict('This material has already been picked and cannot be removed.');
  db.prepare('DELETE FROM job_order_materials WHERE id = ?').run(line.id);
  return getJobOrder(db, job.id);
}

// Status is set manually. A job may only be completed once every material is picked.
export function updateJobStatus(db, id, status) {
  if (!JOB_STATUSES.includes(status)) throw badRequest(`Status must be one of: ${JOB_STATUSES.join(', ')}.`);
  const job = getJobOrder(db, id);
  if (status === 'Completed' && (job.line_count === 0 || job.picked_count < job.line_count)) {
    throw conflict('A job order can only be completed after all of its materials have been picked.');
  }
  db.prepare("UPDATE job_orders SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, job.id);
  return getJobOrder(db, job.id);
}
