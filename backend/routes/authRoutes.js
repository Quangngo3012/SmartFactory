import express from 'express';
import rateLimit from 'express-rate-limit';
import { loginUser, registerUser, getUsers, deleteUser, toggleUserStatus, updateMyProfile, changeMyPassword } from '../controllers/authController.js';
import { protect, admin } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { loginValidator, registerValidator, userIdParamValidator } from '../validators/authValidators.js';

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Dang nhap qua nhieu lan, vui long thu lai sau.' }
});

router.post('/login', loginLimiter, loginValidator, validateRequest, loginUser);
router.post('/register', protect, admin, registerValidator, validateRequest, registerUser);
router.put('/profile', protect, updateMyProfile);
router.put('/doi-mat-khau', protect, changeMyPassword);

router.get('/users', protect, admin, getUsers);

router.route('/users/:id')
  .delete(protect, admin, userIdParamValidator, validateRequest, deleteUser);

router.put('/users/:id/status', protect, admin, userIdParamValidator, validateRequest, toggleUserStatus);

export default router;
