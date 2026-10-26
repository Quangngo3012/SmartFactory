import { body, param } from 'express-validator';

export const createQaqcValidator = [
  body('loaiKiemDinh').isIn(['DAU_VAO', 'XUAT_KHO', 'HANG_TRA_LAI', 'DAU_RA']),
  body('hinhThucKiem').optional().isIn(['TOAN_BO', 'XAC_SUAT']),
  body('phieuDeNghi').optional({ nullable: true }).isMongoId(),
  body('nhaCungCap').optional({ nullable: true }).isMongoId(),
  body('danhSachKiemTra.*.soLuongLo').optional().isInt({ min: 0 }),
  body('danhSachKiemTra.*.soLuongTraNCC').optional().isInt({ min: 0 }),
  body('phieuThamChieu').optional().isString().trim().isLength({ max: 100 }),
  body('ghiChu').optional().isString().trim().isLength({ max: 500 }),
  body('ketQua').optional().isIn(['DAT', 'KHONG_DAT', 'DUYET_MOT_PHAN', 'CHO_KIEM_TRA']),
  body('danhSachKiemTra').isArray({ min: 1 }),
  body('danhSachKiemTra.*.hangHoa').isMongoId(),
  body('danhSachKiemTra.*.soLuongKiemTra').isInt({ min: 1 }),
  body('danhSachKiemTra.*.soLuongDat').isInt({ min: 0 }),
  body('danhSachKiemTra.*.soLuongLoi').optional().isInt({ min: 0 }),
  body('danhSachKiemTra.*.soLuongSuaLai').optional().isInt({ min: 0 }),
  body('danhSachKiemTra.*.soLuongHuy').optional().isInt({ min: 0 }),
  body('lenhSanXuat').optional({ nullable: true }).isMongoId(),
  body('danhSachKiemTra.*.loaiLoi').optional().isString().trim().isLength({ max: 200 })
];

export const updateQaqcValidator = [
  param('id').isMongoId(),
  body('ghiChu').optional().isString().trim().isLength({ max: 500 }),
  body('ketQua').optional().isIn(['DAT', 'KHONG_DAT', 'DUYET_MOT_PHAN', 'CHO_KIEM_TRA']),
  body('danhSachKiemTra').optional().isArray({ min: 1 }),
  body('nhaCungCap').optional({ nullable: true }).isMongoId(),
  body('danhSachKiemTra.*.soLuongLo').optional().isInt({ min: 0 }),
  body('danhSachKiemTra.*.soLuongTraNCC').optional().isInt({ min: 0 }),
  body('danhSachKiemTra.*.hangHoa').optional().isMongoId(),
  body('danhSachKiemTra.*.soLuongKiemTra').optional().isInt({ min: 1 }),
  body('danhSachKiemTra.*.soLuongDat').optional().isInt({ min: 0 }),
  body('danhSachKiemTra.*.soLuongLoi').optional().isInt({ min: 0 }),
  body('danhSachKiemTra.*.soLuongSuaLai').optional().isInt({ min: 0 }),
  body('danhSachKiemTra.*.soLuongHuy').optional().isInt({ min: 0 }),
  body('danhSachKiemTra.*.loaiLoi').optional().isString().trim().isLength({ max: 200 })
];
