import { body } from 'express-validator';

export const initTonKhoValidator = [
  body().isEmpty()
];

export const importBulkValidator = [
  body('items').isArray().withMessage('Items must be an array')
];
