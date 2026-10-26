import { body, param } from 'express-validator';

export const saveBomValidator = [
  body('thanhPhamId').isMongoId(),
  body('danhSachVatTu').isArray({ min: 1 }),
  body('danhSachVatTu.*.vatTuId').isMongoId(),
  body('danhSachVatTu.*.soLuong').isFloat({ gt: 0 }),
  body('danhSachVatTu.*.haoHut_PhanTram').optional().isFloat({ min: 0, max: 100 })
];

export const bomIdParamValidator = [
  param('id').isMongoId()
];
