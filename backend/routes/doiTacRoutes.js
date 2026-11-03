// MOD-2 · /api/doitac — xem: 4 vai trò văn phòng (không có tổ trưởng); thêm / sửa: ADMIN, THU_KHO; xoá: ADMIN (SRS F2.3).
import express from 'express';
import { doiTac } from '../controllers/danhMucController.js';
import { protect, admin, authorizeRoles, vanPhong } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { idValidator, taoDoiTacValidator, suaDoiTacValidator } from '../validators/danhMucValidators.js';

const router = express.Router();
const quanTriHoacThuKho = authorizeRoles('ADMIN', 'THU_KHO');

router.route('/')
  .get(protect, vanPhong, doiTac.getDanhSach)
  .post(protect, quanTriHoacThuKho, taoDoiTacValidator, validateRequest, doiTac.tao);

router.route('/:id')
  .put(protect, quanTriHoacThuKho, suaDoiTacValidator, validateRequest, doiTac.capNhat)
  .delete(protect, admin, idValidator, validateRequest, doiTac.xoa);

export default router;
