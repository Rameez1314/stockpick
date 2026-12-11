import { Router } from 'express';
import { getDashboard } from '../services/dashboardService.js';

export default function dashboardRoutes(db) {
  const router = Router();
  router.get('/', (req, res) => res.json(getDashboard(db)));
  return router;
}
