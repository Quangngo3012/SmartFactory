// F5.2–F5.4 — kiểm định dạng phiếu đề nghị. Câu nghiệp vụ nguyên văn AC (lý do trả lại, hạn mức, trạng thái…) kiểm trong controller.
import { body, param } from 'express-validator';
import { LOAI_PHIEU_DE_NGHI } from '../models/PhieuDeNghi.js';

export const idValidator = [param('id').isInt({ min: 1 }).withMessage('Mã bản ghi (id) không hợp lệ')];

const chuoi = (truong, ten, max) => body(truong).optional({ values: 'null' })
  .isString().withMessage(`${ten} phải là chuỗi`).trim().isLength({ max }).withMessage(`${ten} tối đa ${max} ký tự`);
const idTuyChon = (truong, ten) => body(truong).optional({ values: 'falsy' })
  .isInt({ min: 1 }).withMessage(`${ten} không hợp lệ`).toInt();
const so = (truong, ten, dieuKien) => body(truong).optional({ values: 'null' })
  .isFloat({ ...dieuKien, max: 99999999999999 }).withMessage(ten).toFloat();

const noiDungPhieu = [
  body('ngay').optional({ values: 'falsy' }).isISO8601().withMessage('Ngày phiếu không đúng định dạng'),
  chuoi('nguoiDeNghi', 'Người đề nghị', 100),
  // S4: khoá ngoại. Bắt buộc theo loại phiếu (tổ với xuất NVL / trả lại, kho nhập với điều chuyển) kiểm trong controller
  idTuyChon('toSanXuatId', 'Bộ phận (tổ sản xuất)'),
  idTuyChon('khoXuatId', 'Kho'),
  idTuyChon('khoNhapId', 'Kho nhập'),
  chuoi('lyDo', 'Lý do', 1000),
  chuoi('phuongTienVC', 'Phương tiện vận chuyển', 150),
  chuoi('benChiuPhiVC', 'Bên chịu phí vận chuyển', 100),
  chuoi('maSoThue', 'Mã số thuế', 30),
  chuoi('soDienThoai', 'Số điện thoại', 30),
  chuoi('ghiChu', 'Ghi chú', 1000),
  body('danhSachHang').isArray({ min: 1 }).withMessage('Danh sách hàng không được để trống'),
  // Bắt buộc chọn hàng hoá ngay lúc lập (bản gốc cho dòng gõ tay tên hàng → tới lúc hoàn tất mới báo lỗi, phiếu kẹt ở Đã duyệt)
  body('danhSachHang.*.hangHoaId').isInt({ min: 1 }).withMessage('Dòng hàng chưa chọn hàng hoá').toInt(),
  so('danhSachHang.*.slCan', 'Số lượng đề nghị phải lớn hơn 0', { gt: 0 }),
  body('danhSachHang.*.slCan').exists({ values: 'null' }).withMessage('Số lượng đề nghị phải lớn hơn 0'),
  chuoi('danhSachHang.*.ghiChu', 'Ghi chú dòng', 500),
];

export const taoPhieuValidator = [
  body('loaiPhieu').isIn(LOAI_PHIEU_DE_NGHI).withMessage('Loại phiếu không hợp lệ'),
  idTuyChon('phieuXuatGocId', 'Phiếu xuất gốc'),
  idTuyChon('phieuTraLaiId', 'Phiếu trả lại'),
  ...noiDungPhieu,
];

export const suaPhieuValidator = [...idValidator, ...noiDungPhieu];

export const duyetValidator = [
  ...idValidator,
  body('danhSachHang').optional().isArray().withMessage('Danh sách hàng phải là mảng'),
  so('danhSachHang.*.thucXuat', 'Số thực xuất không được âm', { min: 0 }),
  so('danhSachHang.*.donGia', 'Đơn giá không được âm', { min: 0 }),
];

export const tuChoiValidator = [...idValidator, chuoi('lyDo', 'Lý do từ chối', 500)];
