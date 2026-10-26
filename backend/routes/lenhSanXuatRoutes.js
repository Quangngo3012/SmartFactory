import express from 'express';
import { protect, authorizeRoles, admin } from '../middleware/authMiddleware.js';
import {
  getDanhSachLenh,
  getChiTietLenh,
  taoLenh,
  capNhatTienDo,
  capNhatTrangThai,
  xoaLenh,
} from '../controllers/lenhSanXuatController.js';

const router = express.Router();

// QA_QC cần đọc được lệnh SX để gắn phiếu kiểm định đầu ra (chỉ đọc, không sửa)
router.get('/', protect, authorizeRoles('ADMIN', 'QUAN_DOC', 'THU_KHO', 'QA_QC'), getDanhSachLenh);
router.get('/:id', protect, authorizeRoles('ADMIN', 'QUAN_DOC', 'THU_KHO'), getChiTietLenh);
router.post('/', protect, authorizeRoles('ADMIN', 'QUAN_DOC'), taoLenh);
router.patch('/:id/tiendo', protect, authorizeRoles('ADMIN', 'QUAN_DOC'), capNhatTienDo);
router.patch('/:id/trangthai', protect, authorizeRoles('ADMIN', 'QUAN_DOC'), capNhatTrangThai);
router.delete('/:id', protect, admin, xoaLenh);

export default router;
