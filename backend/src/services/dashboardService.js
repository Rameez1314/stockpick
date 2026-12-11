import { listMaterials } from './materialService.js';
import { listMovements } from './stockService.js';
import { JOB_STATUSES } from './jobOrderService.js';

// Everything the dashboard shows, computed from saved data on every request.
export function getDashboard(db) {
  const materials = listMaterials(db);
  const lowStock = materials.filter((m) => m.is_low_stock);

  const jobStatusCounts = Object.fromEntries(JOB_STATUSES.map((s) => [s, 0]));
  db.prepare('SELECT status, COUNT(*) AS count FROM job_orders GROUP BY status').all()
    .forEach((row) => { jobStatusCounts[row.status] = row.count; });

  const recentJobs = db.prepare(`
    SELECT id, job_code, description, status, updated_at FROM job_orders
    ORDER BY updated_at DESC, id DESC LIMIT 5`).all();

  return {
    total_materials: materials.length,
    out_of_stock_count: materials.filter((m) => m.quantity_on_hand === 0).length,
    low_stock_count: lowStock.length,
    open_job_count: jobStatusCounts.Planned + jobStatusCounts['In Progress'],
    job_status_counts: jobStatusCounts,
    low_stock: lowStock,
    current_stock: materials,
    recent_movements: listMovements(db, { limit: 10 }),
    recent_jobs: recentJobs,
  };
}
