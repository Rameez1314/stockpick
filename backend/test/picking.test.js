import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { startTestServer, sampleMaterial } from './helpers.js';

let api;
let timber; // 100 available
let screws; // 3 available
let job;
before(async () => {
  api = await startTestServer();
  timber = (await api.post('/materials', sampleMaterial())).body;
  screws = (await api.post('/materials', sampleMaterial({ material_code: 'MAT-002', name: 'Wood screws', unit: 'box', quantity_on_hand: 3 }))).body;
  job = (await api.post('/job-orders', {
    job_code: 'JOB-1',
    materials: [
      { material_id: timber.id, required_quantity: 10 },
      { material_id: screws.id, required_quantity: 5 },
    ],
  })).body;
});
after(() => api.close());

const quantityOf = async (id) => (await api.get(`/materials/${id}`)).body.quantity_on_hand;
const lineFor = (material) => job.materials.find((l) => l.material_id === material.id);
const pickingCount = () => api.db.prepare('SELECT COUNT(*) AS n FROM picking_records').get().n;
const confirm = (line, quantity, key = randomUUID()) => api.post('/picking/confirm', {
  job_order_material_id: line.id, picked_quantity: quantity, confirmation_key: key,
});

test('TC-PCK-01: picking list shows material, location, required and available stock', async () => {
  const { body } = await api.get(`/job-orders/${job.id}`);
  const screwLine = body.materials.find((l) => l.material_id === screws.id);
  assert.equal(screwLine.storage_location, 'A-01');
  assert.equal(screwLine.required_quantity, 5);
  assert.equal(screwLine.quantity_on_hand, 3);
  assert.equal(screwLine.enough_stock, false);
  assert.equal(body.materials.find((l) => l.material_id === timber.id).enough_stock, true);
});

test('TC-PCK-02: insufficient stock is rejected and inventory is unchanged', async () => {
  const res = await confirm(lineFor(screws), 5);
  assert.equal(res.status, 409);
  assert.match(res.body.error, /Insufficient stock/);
  assert.equal(await quantityOf(screws.id), 3);
  assert.equal(pickingCount(), 0);
  assert.equal((await api.get('/stock-movements?type=PICKING')).body.length, 0);
});

test('TC-PCK-03: picked quantity must match the required quantity', async () => {
  for (const quantity of [9, 11, 0, -1]) {
    assert.equal((await confirm(lineFor(timber), quantity)).status, 400);
  }
  assert.equal(await quantityOf(timber.id), 100);
});

test('TC-PCK-04: confirmation deducts stock exactly once and records a PICKING movement', async () => {
  const res = await confirm(lineFor(timber), 10, 'key-timber');
  assert.equal(res.status, 201);
  assert.equal(res.body.already_confirmed, false);
  assert.equal(await quantityOf(timber.id), 90);
  const movements = (await api.get('/stock-movements?type=PICKING')).body;
  assert.equal(movements.length, 1);
  assert.equal(movements[0].reference, 'Job JOB-1');
  assert.equal(res.body.job.status, 'In Progress', 'first pick starts the job');
});

test('TC-PCK-05: repeating the same confirmation does not deduct again', async () => {
  const res = await confirm(lineFor(timber), 10, 'key-timber');
  assert.equal(res.status, 200);
  assert.equal(res.body.already_confirmed, true);
  assert.equal(await quantityOf(timber.id), 90);
  assert.equal(pickingCount(), 1);
});

test('TC-PCK-06: a new confirmation for an already picked line is rejected', async () => {
  const res = await confirm(lineFor(timber), 10, 'another-key');
  assert.equal(res.status, 409);
  assert.match(res.body.error, /already been picked/);
  assert.equal(await quantityOf(timber.id), 90);
});

test('TC-PCK-07: simultaneous double-click deducts only once', async () => {
  await api.post('/stock-movements', { material_id: screws.id, movement_type: 'IN', quantity: 10 }); // now 13
  const results = await Promise.all([
    confirm(lineFor(screws), 5, 'double-click'),
    confirm(lineFor(screws), 5, 'double-click'),
    confirm(lineFor(screws), 5, 'different-tab'),
  ]);
  const statuses = results.map((r) => r.status).sort();
  assert.equal(statuses.filter((s) => s === 201).length, 1, `statuses: ${statuses}`);
  assert.equal(await quantityOf(screws.id), 8);
  assert.equal(pickingCount(), 2);
});

test('TC-PCK-08: job can be completed once all lines are picked; completed jobs cannot be picked', async () => {
  const res = await api.patch(`/job-orders/${job.id}/status`, { status: 'Completed' });
  assert.equal(res.status, 200);

  const other = (await api.post('/job-orders', { job_code: 'JOB-2', materials: [{ material_id: timber.id, required_quantity: 1 }] })).body;
  api.db.prepare("UPDATE job_orders SET status = 'Completed' WHERE id = ?").run(other.id);
  const blocked = await confirm(other.materials[0], 1);
  assert.equal(blocked.status, 409);
  assert.equal(await quantityOf(timber.id), 90);
});

test('TC-PCK-09: missing key or unknown line is rejected', async () => {
  assert.equal((await api.post('/picking/confirm', { job_order_material_id: lineFor(timber).id, picked_quantity: 10 })).status, 400);
  assert.equal((await confirm({ id: 9999 }, 1)).status, 404);
});
