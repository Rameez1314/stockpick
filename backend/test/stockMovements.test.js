import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, sampleMaterial } from './helpers.js';

let api;
let material;
before(async () => {
  api = await startTestServer();
  material = (await api.post('/materials', sampleMaterial({ quantity_on_hand: 50 }))).body;
});
after(() => api.close());

const quantityOf = async (id) => (await api.get(`/materials/${id}`)).body.quantity_on_hand;

test('TC-STK-01: incoming stock increases the balance', async () => {
  const res = await api.post('/stock-movements', {
    material_id: material.id, movement_type: 'IN', quantity: 30, reference: 'PO-1001',
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.movement_type, 'IN');
  assert.equal(await quantityOf(material.id), 80);
});

test('TC-STK-02: outgoing stock decreases the balance', async () => {
  const res = await api.post('/stock-movements', { material_id: material.id, movement_type: 'OUT', quantity: 25 });
  assert.equal(res.status, 201);
  assert.equal(await quantityOf(material.id), 55);
});

test('TC-STK-03: zero, negative and non-numeric quantities are rejected', async () => {
  for (const quantity of [0, -5, 'abc', 2.5, null]) {
    const res = await api.post('/stock-movements', { material_id: material.id, movement_type: 'IN', quantity });
    assert.equal(res.status, 400, `quantity ${quantity} should be rejected`);
  }
  assert.equal(await quantityOf(material.id), 55);
});

test('TC-STK-04: outgoing quantity above available stock is rejected and stock is unchanged', async () => {
  const before = (await api.get('/stock-movements')).body.length;
  const res = await api.post('/stock-movements', { material_id: material.id, movement_type: 'OUT', quantity: 56 });
  assert.equal(res.status, 409);
  assert.match(res.body.error, /Insufficient stock/);
  assert.equal(await quantityOf(material.id), 55);
  assert.equal((await api.get('/stock-movements')).body.length, before, 'no history row written');
});

test('TC-STK-05: outgoing exactly the available stock leaves zero', async () => {
  const other = (await api.post('/materials', sampleMaterial({ material_code: 'MAT-Z', quantity_on_hand: 7 }))).body;
  const res = await api.post('/stock-movements', { material_id: other.id, movement_type: 'OUT', quantity: 7 });
  assert.equal(res.status, 201);
  assert.equal(await quantityOf(other.id), 0);
});

test('TC-STK-06: invalid type or unknown material is rejected', async () => {
  assert.equal((await api.post('/stock-movements', { material_id: material.id, movement_type: 'MOVE', quantity: 1 })).status, 400);
  assert.equal((await api.post('/stock-movements', { material_id: 9999, movement_type: 'IN', quantity: 1 })).status, 404);
  assert.equal((await api.post('/stock-movements', { movement_type: 'IN', quantity: 1 })).status, 400);
});

test('TC-STK-07: history shows material, type, quantity and date, newest first, and can be filtered', async () => {
  const all = (await api.get('/stock-movements')).body;
  assert.ok(all.length >= 4);
  const latest = all[0];
  assert.equal(latest.material_code, 'MAT-Z');
  for (const key of ['material_name', 'movement_type', 'quantity', 'created_at']) assert.ok(key in latest);

  const onlyIn = (await api.get(`/stock-movements?type=IN&material_id=${material.id}`)).body;
  assert.ok(onlyIn.every((m) => m.movement_type === 'IN' && m.material_id === material.id));
  assert.deepEqual(onlyIn.map((m) => m.quantity), [30, 50]);
});
