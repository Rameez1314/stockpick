import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, sampleMaterial } from './helpers.js';

let api;
before(async () => { api = await startTestServer(); });
after(() => api.close());

test('TC-MAT-01: creates a material with all required fields', async () => {
  const res = await api.post('/materials', sampleMaterial());
  assert.equal(res.status, 201);
  assert.equal(res.body.material_code, 'MAT-001');
  assert.equal(res.body.unit, 'pcs');
  assert.equal(res.body.quantity_on_hand, 100);
  assert.equal(res.body.storage_location, 'A-01');
  assert.equal(res.body.minimum_stock_level, 20);
});

test('TC-MAT-02: initial quantity is recorded as an IN movement', () => {
  const rows = api.db.prepare("SELECT movement_type, quantity FROM stock_movements").all();
  assert.deepEqual(rows.map((r) => ({ ...r })), [{ movement_type: 'IN', quantity: 100 }]);
});

test('TC-MAT-03: rejects a duplicate Material ID (case-insensitive)', async () => {
  const res = await api.post('/materials', sampleMaterial({ material_code: 'mat-001' }));
  assert.equal(res.status, 409);
  assert.match(res.body.error, /already exists/);
});

test('TC-MAT-04: rejects missing fields and negative values', async () => {
  const missing = await api.post('/materials', sampleMaterial({ name: '  ' }));
  assert.equal(missing.status, 400);
  const negativeQty = await api.post('/materials', sampleMaterial({ material_code: 'X1', quantity_on_hand: -1 }));
  assert.equal(negativeQty.status, 400);
  const negativeMin = await api.post('/materials', sampleMaterial({ material_code: 'X2', minimum_stock_level: -5 }));
  assert.equal(negativeMin.status, 400);
  const decimal = await api.post('/materials', sampleMaterial({ material_code: 'X3', quantity_on_hand: 1.5 }));
  assert.equal(decimal.status, 400);
});

test('TC-MAT-05: editing details does not change the stock quantity', async () => {
  const { body: list } = await api.get('/materials');
  const id = list[0].id;
  const res = await api.put(`/materials/${id}`, {
    ...sampleMaterial({ name: 'Pine timber 50x100 (planed)', storage_location: 'A-02' }),
    quantity_on_hand: 9999,
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.name, 'Pine timber 50x100 (planed)');
  assert.equal(res.body.storage_location, 'A-02');
  assert.equal(res.body.quantity_on_hand, 100);
});

test('TC-MAT-06: editing to another material\'s ID is rejected', async () => {
  const other = await api.post('/materials', sampleMaterial({ material_code: 'MAT-002', name: 'Wood screws 4x40' }));
  const res = await api.put(`/materials/${other.body.id}`, { material_code: 'MAT-001' });
  assert.equal(res.status, 409);
});

test('TC-MAT-07: searches by name or Material ID', async () => {
  const byName = await api.get('/materials?search=screw');
  assert.deepEqual(byName.body.map((m) => m.material_code), ['MAT-002']);
  const byCode = await api.get('/materials?search=MAT-001');
  assert.deepEqual(byCode.body.map((m) => m.material_code), ['MAT-001']);
  const none = await api.get('/materials?search=nothing-matches');
  assert.deepEqual(none.body, []);
});

test('TC-MAT-08: unknown material returns 404', async () => {
  assert.equal((await api.get('/materials/9999')).status, 404);
  assert.equal((await api.get('/materials/abc')).status, 404);
});
