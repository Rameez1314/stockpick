import { openDatabase } from '../src/database/db.js';
import { createApp } from '../src/app.js';

// Starts the API on a random port with a fresh in-memory database.
export async function startTestServer() {
  const db = openDatabase(':memory:');
  const server = createApp(db).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://localhost:${server.address().port}/api`;

  async function request(method, path, body) {
    const res = await fetch(baseUrl + path, {
      method,
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  }

  return {
    db,
    get: (path) => request('GET', path),
    post: (path, body) => request('POST', path, body),
    put: (path, body) => request('PUT', path, body),
    patch: (path, body) => request('PATCH', path, body),
    del: (path) => request('DELETE', path),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

export const sampleMaterial = (overrides = {}) => ({
  material_code: 'MAT-001',
  name: 'Pine timber 50x100',
  unit: 'pcs',
  quantity_on_hand: 100,
  storage_location: 'A-01',
  minimum_stock_level: 20,
  ...overrides,
});
