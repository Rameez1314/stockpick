import { Router } from 'express';
import { listMovements, recordMovement } from '../services/stockService.js';

export default function stockMovementRoutes(db) {
  const router = Router();

  router.get('/', (req, res) => res.json(listMovements(db, req.query)));
  router.post('/', (req, res) => res.status(201).json(recordMovement(db, req.body)));

  return router;
}
