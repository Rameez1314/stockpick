import express from 'express';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import materialRoutes from './routes/materials.js';
import stockMovementRoutes from './routes/stockMovements.js';
import jobOrderRoutes from './routes/jobOrders.js';
import pickingRoutes from './routes/picking.js';
import dashboardRoutes from './routes/dashboard.js';

const frontendDist = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'frontend', 'dist');

export function createApp(db) {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/materials', materialRoutes(db));
  app.use('/api/stock-movements', stockMovementRoutes(db));
  app.use('/api/job-orders', jobOrderRoutes(db));
  app.use('/api/picking', pickingRoutes(db));
  app.use('/api/dashboard', dashboardRoutes(db));

  app.use('/api', (req, res) => res.status(404).json({ error: 'API endpoint not found.' }));

  // Serve the built React app (npm run build in frontend/) from the same server.
  if (existsSync(frontendDist)) {
    app.use(express.static(frontendDist));
    app.get('/{*path}', (req, res) => res.sendFile(join(frontendDist, 'index.html')));
  }

  // Central error handler: known validation errors keep their status,
  // anything unexpected becomes a 500 without leaking internals.
  app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Request body is not valid JSON.' });
    }
    if (err.status) return res.status(err.status).json({ error: err.message });
    console.error(err);
    return res.status(500).json({ error: 'Unexpected server error.' });
  });

  return app;
}
