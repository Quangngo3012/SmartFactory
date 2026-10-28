// MOD-2 · /api/cauhinh — xem cấu hình: mọi vai trò (đầu phiếu in); sửa + thông tin hệ thống: ADMIN (SRS F2.4, F2.5).
import express from 'express';
import { getCauHinh, updateCauHinh, getSystemInfo } from '../controllers/cauHinhController.js';
import { protect, admin } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { cauHinhValidator } from '../validators/danhMucValidators.js';

const router = express.Router();

router.get('/system-info', protect, admin, getSystemInfo);

router.route('/')
  .get(protect, getCauHinh)
  .put(protect, admin, cauHinhValidator, validateRequest, updateCauHinh);

export default router;
