import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, sampleMaterial } from './helpers.js';

let api;
let timber;
let paint;
before(async () => {
  api = await startTestServer();
  timber = (await api.post('/materials', sampleMaterial({ quantity_on_hand: 100, minimum_stock_level: 20 }))).body;
  paint = (await api.post('/materials', sampleMaterial({
    material_code: 'MAT-002', name: 'White paint', unit: 'can', quantity_on_hand: 8, minimum_stock_level: 10,
  }))).body;
  await api.post('/job-orders', { job_code: 'JOB-A', materials: [{ material_id: timber.id, required_quantity: 5 }] });
  await api.post('/job-orders', { job_code: 'JOB-B' });
});
after(() => api.close());

test('TC-DSH-01: dashboard shows totals, low stock and job status counts', async () => {
  const { status, body } = await api.get('/dashboard');
  assert.equal(status, 200);
  assert.equal(body.total_materials, 2);
  assert.equal(body.low_stock_count, 1);
  assert.deepEqual(body.low_stock.map((m) => m.material_code), ['MAT-002']);
  assert.deepEqual(body.job_status_counts, { Planned: 2, 'In Progress': 0, Completed: 0 });
  assert.equal(body.open_job_count, 2);
  assert.equal(body.current_stock.length, 2);
});

test('TC-DSH-02: dashboard values reflect saved transactions', async () => {
  // Timber drops to its minimum (20) -> becomes low stock.
  await api.post('/stock-movements', { material_id: timber.id, movement_type: 'OUT', quantity: 80 });
  // Paint is restocked above its minimum -> no longer low stock.
  await api.post('/stock-movements', { material_id: paint.id, movement_type: 'IN', quantity: 12 });

  const { body } = await api.get('/dashboard');
  assert.deepEqual(body.low_stock.map((m) => m.material_code), ['MAT-001']);
  assert.equal(body.current_stock.find((m) => m.id === timber.id).quantity_on_hand, 20);
  assert.equal(body.recent_movements[0].material_code, 'MAT-002');
  assert.equal(body.recent_movements[0].quantity, 12);
  assert.ok(body.recent_movements.length <= 10);
});

test('TC-RPT-01: movement report filters by date range and validates dates', async () => {
  const today = new Date().toISOString().slice(0, 10);
  const todays = (await api.get(`/stock-movements?from=${today}&to=${today}`)).body;
  assert.equal(todays.length, 4);
  const future = (await api.get('/stock-movements?from=2999-01-01')).body;
  assert.equal(future.length, 0);
  assert.equal((await api.get('/stock-movements?from=11-12-2026')).status, 400);
});
