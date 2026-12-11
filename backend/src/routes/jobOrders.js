import { Router } from 'express';
import {
  listJobOrders, getJobOrder, createJobOrder, addJobMaterial, removeJobMaterial, updateJobStatus,
} from '../services/jobOrderService.js';

export default function jobOrderRoutes(db) {
  const router = Router();

  router.get('/', (req, res) => res.json(listJobOrders(db, req.query)));
  router.get('/:id', (req, res) => res.json(getJobOrder(db, req.params.id)));
  router.post('/', (req, res) => res.status(201).json(createJobOrder(db, req.body)));
  router.post('/:id/materials', (req, res) => res.status(201).json(addJobMaterial(db, req.params.id, req.body)));
  router.delete('/:id/materials/:lineId', (req, res) => res.json(removeJobMaterial(db, req.params.id, req.params.lineId)));
  router.patch('/:id/status', (req, res) => res.json(updateJobStatus(db, req.params.id, req.body?.status)));

  return router;
}
