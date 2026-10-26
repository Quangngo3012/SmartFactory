import jwt from 'jsonwebtoken';
import NguoiDung from '../models/NguoiDung.js';

// Middleware kiểm tra user đã đăng nhập chưa
export const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      req.user = await NguoiDung.findById(decoded.id).select('-matKhau');
      
      if (!req.user || req.user.trangThai === 'TamKhoa') {
        return res.status(401).json({ message: 'Không có quyền truy cập, tài khoản bị khóa hoặc không tồn tại' });
      }
      return next();
    } catch (error) {
      return res.status(401).json({ message: 'Không có quyền truy cập, token hỏng' });
    }
  }

  return res.status(401).json({ message: 'Không có quyền truy cập, không có token' });
};

// Middleware kiểm tra quyền Admin
export const admin = (req, res, next) => {
  if (req.user && req.user.vaiTro === 'ADMIN') {
    next();
  } else {
    res.status(403).json({ message: 'Chỉ Admin mới có quyền thực hiện hành động này' });
  }
};

// Hàm hỗ trợ tạo middleware kiểm tra quyền cụ thể theo Role
export const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.vaiTro)) {
      return res.status(403).json({ 
        message: `Quyền truy cập bị từ chối. Chỉ vai trò ${roles.join(', ')} mới được phép.`
      });
    }
    next();
  };
};
