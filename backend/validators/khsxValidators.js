import { body } from 'express-validator';

export const bocTachValidator = [
  body('danhSachThanhPham').isArray({ min: 1 }),
  body('danhSachThanhPham.*.thanhPhamId').isMongoId(),
  body('danhSachThanhPham.*.soLuong').isInt({ min: 1 })
];

export const createKhsxValidator = [
  body('danhSachThanhPham').isArray({ min: 1 }),
  body('danhSachThanhPham.*.thanhPhamId').isMongoId(),
  body('danhSachThanhPham.*.soLuong').isInt({ min: 1 }),
  body('bangVatTuCanThiet').isArray({ min: 1 }),
  body('bangVatTuCanThiet.*.vatTu').custom((value) => {
    const idValue = typeof value === 'string' ? value : value?._id;
    return typeof idValue === 'string' && /^[a-f\d]{24}$/i.test(idValue);
  }),
  body('bangVatTuCanThiet.*.tongCanThiet').isFloat({ min: 0 }),
  body('bangVatTuCanThiet.*.tonKhoHienTai').isFloat({ min: 0 }),
  body('bangVatTuCanThiet.*.canMuaThem').isFloat({ min: 0 }),
  body('trangThai').optional().isIn(['DANG_LAP', 'CHO_DUYET', 'DA_DUYET', 'HOAN_THANH', 'DA_HUY'])
];
