import express from 'express';
import { getDoiTacList, createDoiTac, updateDoiTac, deleteDoiTac } from '../controllers/doiTacController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

router.route('/')
  .get(protect, getDoiTacList)
  .post(protect, authorizeRoles('ADMIN', 'THU_KHO'), createDoiTac);

router.route('/:id')
  .put(protect, authorizeRoles('ADMIN', 'THU_KHO'), updateDoiTac)
  .delete(protect, authorizeRoles('ADMIN'), deleteDoiTac);

export default router;
