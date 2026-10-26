import express from 'express';
import { getToSanXuatList, createToSanXuat, updateToSanXuat, deleteToSanXuat } from '../controllers/toSanXuatController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

router.route('/')
  .get(protect, getToSanXuatList)
  .post(protect, authorizeRoles('ADMIN'), createToSanXuat);

router.route('/:id')
  .put(protect, authorizeRoles('ADMIN'), updateToSanXuat)
  .delete(protect, authorizeRoles('ADMIN'), deleteToSanXuat);

export default router;
