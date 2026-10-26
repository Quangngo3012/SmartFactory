// MOD-1 · /api/auth — đường dẫn giữ nguyên bản gốc (SRS D4); quyền theo dòng "Quyền" của F1.1–F1.5.
import express from 'express';
import rateLimit from 'express-rate-limit';
import {
  loginUser, registerUser, getUsers, updateUser, toggleUserStatus, deleteUser, updateMyProfile, changeMyPassword,
} from '../controllers/authController.js';
import { protect, admin } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  loginValidator, registerValidator, updateUserValidator, profileValidator, userIdParamValidator,
} from '../validators/authValidators.js';

const router = express.Router();

// Chống dò mật khẩu: 100 lần / 15 phút / địa chỉ IP (US-CH-01 AC4)
const gioiHanDangNhap = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Đăng nhập quá nhiều lần, vui lòng thử lại sau.' },
});

router.post('/login', gioiHanDangNhap, loginValidator, validateRequest, loginUser);

// Chính mình
router.put('/profile', protect, profileValidator, validateRequest, updateMyProfile);
router.put('/doi-mat-khau', protect, changeMyPassword);

// Chỉ Quản trị
router.post('/register', protect, admin, registerValidator, validateRequest, registerUser);
router.get('/users', protect, admin, getUsers);
router.route('/users/:id')
  .put(protect, admin, updateUserValidator, validateRequest, updateUser)
  .delete(protect, admin, userIdParamValidator, validateRequest, deleteUser);
router.put('/users/:id/status', protect, admin, userIdParamValidator, validateRequest, toggleUserStatus);

export default router;
