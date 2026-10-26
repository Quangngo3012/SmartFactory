import { body, param } from 'express-validator';

export const createHangHoaValidator = [
  body('maHangHoa').isString().trim().notEmpty().isLength({ max: 50 }),
  body('tenHangHoa').isString().trim().notEmpty().isLength({ max: 200 }),
  body('loaiHangHoa').isIn(['VAT_TU', 'BAN_THANH_PHAM', 'THANH_PHAM']),
  body('donViTinh').isString().trim().notEmpty().isLength({ max: 50 }),
  body('quyCach').optional().isString().trim().isLength({ max: 200 })
];

export const updateHangHoaValidator = [
  body('tenHangHoa').optional().isString().trim().notEmpty().isLength({ max: 200 }),
  body('loaiHangHoa').optional().isIn(['VAT_TU', 'BAN_THANH_PHAM', 'THANH_PHAM']),
  body('donViTinh').optional().isString().trim().notEmpty().isLength({ max: 50 }),
  body('quyCach').optional().isString().trim().isLength({ max: 200 })
];

export const hangHoaIdParamValidator = [
  param('id').isMongoId()
];
