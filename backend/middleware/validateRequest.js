import { validationResult } from 'express-validator';

// Gom lỗi của express-validator thành MỘT câu đọc được ngay trên giao diện (giao diện hiển thị `message`)
export const validateRequest = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const cacCau = [...new Set(errors.array().map((e) => e.msg))];
    return res.status(400).json({
      message: `Dữ liệu không hợp lệ: ${cacCau.join('; ')}`,
      errors: errors.array(),
    });
  }
  next();
};
