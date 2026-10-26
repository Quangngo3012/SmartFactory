import { body, param } from 'express-validator';

export const hangHoaValidator = [
  body('maHangHoa')
    .notEmpty().withMessage('Mã hàng hóa không được để trống')
    .isString().withMessage('Mã hàng hóa phải là chuỗi')
    .trim(),
  body('tenHangHoa')
    .notEmpty().withMessage('Tên hàng hóa không được để trống')
    .isString().withMessage('Tên hàng hóa phải là chuỗi')
    .trim(),
  body('loaiHangHoa')
    .isIn(['VAT_TU', 'BAN_THANH_PHAM', 'THANH_PHAM']).withMessage('Loại hàng hóa không hợp lệ'),
  body('donViTinh')
    .notEmpty().withMessage('Đơn vị tính không được để trống')
    .isString().withMessage('Đơn vị tính phải là chuỗi')
    .trim(),
];

export const updateHangHoaValidator = [
  body('maHangHoa').optional().isString().trim(),
  body('tenHangHoa').optional().isString().trim(),
  body('loaiHangHoa').optional().isIn(['VAT_TU', 'BAN_THANH_PHAM', 'THANH_PHAM']),
  body('donViTinh').optional().isString().trim(),
];

export const hangHoaIdParamValidator = [
  param('id').isMongoId().withMessage('ID hàng hóa không hợp lệ'),
];
