import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, sampleMaterial } from './helpers.js';

let api;
let timber;
let screws;
let paint;
let job;
before(async () => {
  api = await startTestServer();
  timber = (await api.post('/materials', sampleMaterial())).body;
  screws = (await api.post('/materials', sampleMaterial({ material_code: 'MAT-002', name: 'Wood screws', unit: 'box' }))).body;
  paint = (await api.post('/materials', sampleMaterial({ material_code: 'MAT-003', name: 'White paint', unit: 'can' }))).body;
});
after(() => api.close());

test('TC-JOB-01: creates a job order with multiple materials', async () => {
  const res = await api.post('/job-orders', {
    job_code: 'JOB-1001',
    description: 'Garden bench',
    materials: [
      { material_id: timber.id, required_quantity: 6 },
      { material_id: screws.id, required_quantity: 2 },
    ],
  });
  assert.equal(res.status, 201);
  job = res.body;
  assert.equal(job.status, 'Planned');
  assert.equal(job.materials.length, 2);
  const line = job.materials[0];
  assert.equal(line.material_code, 'MAT-001');
  assert.equal(line.required_quantity, 6);
  assert.equal(line.storage_location, 'A-01');
  assert.equal(line.picked, false);
});

test('TC-JOB-02: rejects a duplicate Job ID', async () => {
  const res = await api.post('/job-orders', { job_code: 'job-1001' });
  assert.equal(res.status, 409);
});

test('TC-JOB-03: rejects zero/negative required quantity and unknown material, creating nothing', async () => {
  const zero = await api.post('/job-orders', { job_code: 'JOB-BAD1', materials: [{ material_id: timber.id, required_quantity: 0 }] });
  assert.equal(zero.status, 400);
  const negative = await api.post('/job-orders', { job_code: 'JOB-BAD2', materials: [{ material_id: timber.id, required_quantity: -3 }] });
  assert.equal(negative.status, 400);
  const unknown = await api.post('/job-orders', { job_code: 'JOB-BAD3', materials: [{ material_id: 999, required_quantity: 1 }] });
  assert.equal(unknown.status, 404);
  const codes = (await api.get('/job-orders')).body.map((j) => j.job_code);
  assert.deepEqual(codes, ['JOB-1001'], 'failed creations are rolled back');
});

test('TC-JOB-04: adds a material to an existing job, rejecting duplicates', async () => {
  const res = await api.post(`/job-orders/${job.id}/materials`, { material_id: paint.id, required_quantity: 1 });
  assert.equal(res.status, 201);
  assert.equal(res.body.materials.length, 3);
  const duplicate = await api.post(`/job-orders/${job.id}/materials`, { material_id: paint.id, required_quantity: 1 });
  assert.equal(duplicate.status, 409);
});

test('TC-JOB-05: removes an unpicked material line', async () => {
  const line = (await api.get(`/job-orders/${job.id}`)).body.materials.find((l) => l.material_id === paint.id);
  const res = await api.del(`/job-orders/${job.id}/materials/${line.id}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.materials.length, 2);
});

test('TC-JOB-06: updates status and rejects invalid statuses', async () => {
  const res = await api.patch(`/job-orders/${job.id}/status`, { status: 'In Progress' });
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'In Progress');
  assert.equal((await api.patch(`/job-orders/${job.id}/status`, { status: 'Shipped' })).status, 400);
});

test('TC-JOB-07: cannot complete a job before all materials are picked', async () => {
  const res = await api.patch(`/job-orders/${job.id}/status`, { status: 'Completed' });
  assert.equal(res.status, 409);
});

test('TC-JOB-08: lists jobs and filters by status', async () => {
  await api.post('/job-orders', { job_code: 'JOB-1002' });
  const all = (await api.get('/job-orders')).body;
  assert.equal(all.length, 2);
  const planned = (await api.get('/job-orders?status=Planned')).body;
  assert.deepEqual(planned.map((j) => j.job_code), ['JOB-1002']);
  assert.equal((await api.get('/job-orders/9999')).status, 404);
});
