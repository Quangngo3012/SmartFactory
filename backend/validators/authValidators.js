import { body, param } from 'express-validator';

export const loginValidator = [
  body('email').isEmail().normalizeEmail(),
  body('matKhau').isString().isLength({ min: 6, max: 128 })
];

export const registerValidator = [
  body('hoTen').isString().trim().notEmpty().isLength({ max: 100 }),
  body('email').isEmail().normalizeEmail(),
  body('matKhau').isString().isLength({ min: 6, max: 128 }),
  body('vaiTro').isIn(['ADMIN', 'THU_KHO', 'QUAN_DOC', 'QA_QC'])
];

export const userIdParamValidator = [
  param('id').isMongoId()
];
