// MOD-6 · /api/dashboard — trang chủ, chỉ đọc, 4 vai trò văn phòng.
// F6.4 · /api/dashboard/tien-do-to — tiến độ một tổ: tổ trưởng (tổ mình), Quản đốc, Quản trị (?toSanXuatId=).
import express from 'express';
import { getDashboard, getTienDoTo } from '../controllers/dashboardController.js';
import { protect, vanPhong, authorizeRoles } from '../middleware/authMiddleware.js';
import { tienDoToValidator } from '../validators/dashboardValidators.js';
import { validateRequest } from '../middleware/validateRequest.js';

const router = express.Router();
router.get('/', protect, vanPhong, getDashboard);
router.get('/tien-do-to', protect, authorizeRoles('ADMIN', 'QUAN_DOC', 'TO_TRUONG'), tienDoToValidator, validateRequest, getTienDoTo);

export default router;
