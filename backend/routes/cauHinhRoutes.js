import express from 'express';
import { getCauHinh, updateCauHinh, getSystemInfo } from '../controllers/cauHinhController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/system-info', protect, authorizeRoles('ADMIN'), getSystemInfo);

router.route('/')
  .get(protect, getCauHinh)
  .put(protect, authorizeRoles('ADMIN'), updateCauHinh);

export default router;
