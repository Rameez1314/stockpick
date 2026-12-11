// Resets the local database and fills it with clearly labelled DEMO data.
// Usage: npm run seed   (stop the server first)
import { openDatabase } from './db.js';
import { createMaterial } from '../services/materialService.js';
import { recordMovement } from '../services/stockService.js';
import { createJobOrder, updateJobStatus } from '../services/jobOrderService.js';
import { confirmPicking } from '../services/pickingService.js';

const db = openDatabase();
db.exec(`
  DROP TABLE IF EXISTS picking_records;
  DROP TABLE IF EXISTS job_order_materials;
  DROP TABLE IF EXISTS job_orders;
  DROP TABLE IF EXISTS stock_movements;
  DROP TABLE IF EXISTS materials;
`);
db.close();

const seeded = openDatabase();

const materials = [
  ['TMB-001', 'Pine timber 50x100 mm, 3 m', 'pcs', 120, 'A-01', 40],
  ['TMB-002', 'Birch plywood 18 mm, 1220x2440', 'sheet', 25, 'A-02', 10],
  ['TMB-003', 'Oak board 25x150 mm, 2 m', 'pcs', 12, 'A-03', 15],
  ['SCR-001', 'Wood screws 4x40 mm (box of 200)', 'box', 60, 'B-01', 20],
  ['SCR-002', 'Wood screws 5x70 mm (box of 100)', 'box', 8, 'B-02', 10],
  ['FIX-001', 'Steel corner bracket 60 mm', 'pcs', 300, 'B-03', 100],
  ['GLU-001', 'Wood glue D3, 750 ml', 'bottle', 18, 'C-01', 5],
  ['PNT-001', 'White primer paint, 2.7 l', 'can', 14, 'C-02', 6],
  ['PNT-002', 'Clear wood varnish, 1 l', 'can', 3, 'C-03', 5],
  ['SND-001', 'Sanding paper P120 (pack of 50)', 'pack', 9, 'D-01', 4],
].map(([material_code, name, unit, quantity_on_hand, storage_location, minimum_stock_level]) => createMaterial(seeded, {
  material_code, name, unit, quantity_on_hand, storage_location, minimum_stock_level,
}));
const id = (code) => materials.find((m) => m.material_code === code).id;

recordMovement(seeded, { material_id: id('TMB-001'), movement_type: 'IN', quantity: 40, reference: 'Demo delivery PO-2026-101' });
recordMovement(seeded, { material_id: id('SCR-001'), movement_type: 'IN', quantity: 20, reference: 'Demo delivery PO-2026-102' });
recordMovement(seeded, { material_id: id('PNT-001'), movement_type: 'OUT', quantity: 2, reference: 'Demo: workshop maintenance' });
recordMovement(seeded, { material_id: id('TMB-002'), movement_type: 'OUT', quantity: 3, reference: 'Demo: damaged sheets' });

const bench = createJobOrder(seeded, {
  job_code: 'JOB-1001',
  description: '[Demo] Garden bench x4',
  materials: [
    { material_id: id('TMB-001'), required_quantity: 24 },
    { material_id: id('SCR-001'), required_quantity: 4 },
    { material_id: id('PNT-001'), required_quantity: 2 },
  ],
});
bench.materials.forEach((line, index) => confirmPicking(seeded, {
  job_order_material_id: line.id, picked_quantity: line.required_quantity, confirmation_key: `seed-bench-${index}`,
}));
updateJobStatus(seeded, bench.id, 'Completed');

const shelf = createJobOrder(seeded, {
  job_code: 'JOB-1002',
  description: '[Demo] Storage shelf units x2',
  materials: [
    { material_id: id('TMB-002'), required_quantity: 4 },
    { material_id: id('FIX-001'), required_quantity: 32 },
    { material_id: id('SCR-002'), required_quantity: 2 },
  ],
});
confirmPicking(seeded, {
  job_order_material_id: shelf.materials[0].id, picked_quantity: 4, confirmation_key: 'seed-shelf-0',
});

createJobOrder(seeded, {
  job_code: 'JOB-1003',
  description: '[Demo] Oak dining table',
  materials: [
    { material_id: id('TMB-003'), required_quantity: 16 }, // more than in stock: shows the insufficient-stock check
    { material_id: id('GLU-001'), required_quantity: 1 },
    { material_id: id('PNT-002'), required_quantity: 2 },
    { material_id: id('SND-001'), required_quantity: 1 },
  ],
});

seeded.close();
console.log(`Demo data loaded: ${materials.length} materials, 3 job orders.`);
