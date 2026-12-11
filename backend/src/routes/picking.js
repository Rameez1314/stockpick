import { Router } from 'express';
import { confirmPicking } from '../services/pickingService.js';

export default function pickingRoutes(db) {
  const router = Router();

  // 201 for a new confirmation, 200 when the same confirmation is repeated.
  router.post('/confirm', (req, res) => {
    const result = confirmPicking(db, req.body);
    res.status(result.already_confirmed ? 200 : 201).json(result);
  });

  return router;
}
