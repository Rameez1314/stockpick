import { Router } from 'express';
import {
  listMaterials, getMaterial, createMaterial, updateMaterial,
} from '../services/materialService.js';

export default function materialRoutes(db) {
  const router = Router();

  router.get('/', (req, res) => res.json(listMaterials(db, { search: req.query.search })));
  router.get('/:id', (req, res) => res.json(getMaterial(db, req.params.id)));
  router.post('/', (req, res) => res.status(201).json(createMaterial(db, req.body)));
  router.put('/:id', (req, res) => res.json(updateMaterial(db, req.params.id, req.body)));

  return router;
}
