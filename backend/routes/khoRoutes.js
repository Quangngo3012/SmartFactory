import express from 'express';
import { getKhoList, createKho, updateKho, deleteKho } from '../controllers/khoController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

router.route('/')
  .get(protect, getKhoList)
  .post(protect, authorizeRoles('ADMIN'), createKho);

router.route('/:id')
  .put(protect, authorizeRoles('ADMIN'), updateKho)
  .delete(protect, authorizeRoles('ADMIN'), deleteKho);

export default router;
