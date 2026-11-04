// MOD-4 · /api/lenhsx — xem danh sách: 4 vai trò văn phòng; xem chi tiết: ADMIN, QUAN_DOC, THU_KHO;
// phát lệnh / sửa lệnh chưa thực hiện / tiến độ / đổi trạng thái: ADMIN, QUAN_DOC; xoá: ADMIN (SRS F4.1–F4.3).
import express from 'express';
import {
  getDanhSachLenh, getChiTietLenh, taoLenh, suaLenh, capNhatTienDo, capNhatTrangThai, xoaLenh,
} from '../controllers/lenhSanXuatController.js';
import { protect, admin, authorizeRoles, vanPhong } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  idValidator, taoLenhValidator, suaLenhValidator, tienDoValidator, trangThaiLenhValidator,
} from '../validators/lenhSxQcValidators.js';

const router = express.Router();
const quanDoc = authorizeRoles('ADMIN', 'QUAN_DOC');

router.route('/')
  .get(protect, vanPhong, getDanhSachLenh) // tổ trưởng xem lệnh của tổ mình qua /api/dashboard/tien-do-to
  .post(protect, quanDoc, taoLenhValidator, validateRequest, taoLenh);

router.patch('/:id/tiendo', protect, quanDoc, tienDoValidator, validateRequest, capNhatTienDo);
router.patch('/:id/trangthai', protect, quanDoc, trangThaiLenhValidator, validateRequest, capNhatTrangThai);

router.route('/:id')
  .get(protect, authorizeRoles('ADMIN', 'QUAN_DOC', 'THU_KHO'), idValidator, validateRequest, getChiTietLenh)
  .put(protect, quanDoc, suaLenhValidator, validateRequest, suaLenh)
  .delete(protect, admin, idValidator, validateRequest, xoaLenh);

export default router;
