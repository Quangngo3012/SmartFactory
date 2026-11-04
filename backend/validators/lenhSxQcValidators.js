// F4.1–F4.4 — kiểm định dạng lệnh sản xuất và phiếu QC. Câu nghiệp vụ nguyên văn AC (cần ít nhất một sản phẩm,
// số đã làm 0…yêu cầu, đạt + sửa + huỷ = kiểm…) kiểm trong controller vì cần dữ liệu CSDL; ở đây chỉ chặn sai KIỂU.
import { body, param } from 'express-validator';
import { TRANG_THAI_LENH, LOAI_KIEM_DINH, HINH_THUC_KIEM, KET_QUA_QC } from '../models/SanXuatQC.js';

export const idValidator = [param('id').isInt({ min: 1 }).withMessage('Mã bản ghi (id) không hợp lệ')];

const chuoi = (truong, ten, max) => body(truong).optional({ values: 'null' })
  .isString().withMessage(`${ten} phải là chuỗi`).trim().isLength({ max }).withMessage(`${ten} tối đa ${max} ký tự`);
const idTuyChon = (truong, ten) => body(truong).optional({ values: 'falsy' })
  .isInt({ min: 1 }).withMessage(`${ten} không hợp lệ`).toInt();
const soNguyen = (truong, ten, min = 0) => body(truong).optional({ values: 'null' })
  .isInt({ min }).withMessage(`${ten} phải là số nguyên ${min === 0 ? 'không âm' : `từ ${min}`}`).toInt();

export const taoLenhValidator = [
  idTuyChon('keHoachId', 'Kế hoạch'),
  idTuyChon('toSanXuatId', 'Tổ sản xuất'), // bỏ trống → lấy tổ của kế hoạch
  chuoi('ghiChu', 'Ghi chú', 1000),
  body('ngayYeuCau').optional({ values: 'falsy' }).isISO8601().withMessage('Ngày yêu cầu không đúng định dạng'),
  body('danhSachSanPham').optional({ values: 'null' }).isArray().withMessage('Danh sách sản phẩm phải là mảng'),
  body('danhSachSanPham.*.sanPhamId').isInt({ min: 1 }).withMessage('Dòng lệnh chưa chọn sản phẩm').toInt(),
  body('danhSachSanPham.*.soLuongYeuCau').isInt({ min: 1 }).withMessage('Số lượng yêu cầu phải là số nguyên dương').toInt(),
];

// Sửa lệnh (US-QD-04 AC5–AC7): cùng định dạng như phát lệnh; trường không gửi giữ giá trị cũ
export const suaLenhValidator = [...idValidator, ...taoLenhValidator];

export const tienDoValidator = [
  ...idValidator,
  body('capNhat').isArray({ min: 1 }).withMessage('Chưa có dòng tiến độ nào để cập nhật'),
  body('capNhat.*.sanPhamId').isInt({ min: 1 }).withMessage('Dòng tiến độ chưa có sản phẩm').toInt(),
  // Âm / vượt yêu cầu: controller báo đúng câu AC (cần số yêu cầu của từng dòng)
  body('capNhat.*.soLuongDaLam').isInt().withMessage('Số lượng đã làm phải là số nguyên').toInt(),
];

export const trangThaiLenhValidator = [
  ...idValidator,
  body('trangThai').isIn(TRANG_THAI_LENH).withMessage('Trạng thái không hợp lệ'),
];

// HANG_TRA_LAI = F4.6 (xử lý hàng NVL trả lại, có ghi kho) — kiểm nghiệp vụ trong controller
export const phieuQCValidator = [
  body('loaiKiemDinh').isIn(LOAI_KIEM_DINH).withMessage('Loại kiểm định không hợp lệ'),
  body('hinhThucKiem').optional({ values: 'falsy' }).isIn(HINH_THUC_KIEM).withMessage('Hình thức kiểm không hợp lệ'),
  body('ketQua').optional({ values: 'falsy' }).isIn(KET_QUA_QC).withMessage('Kết quả kiểm định không hợp lệ'),
  idTuyChon('lenhSanXuatId', 'Lệnh sản xuất'),
  idTuyChon('phieuDeNghiId', 'Phiếu đề nghị'),
  idTuyChon('nhaCungCapId', 'Nhà cung cấp'),
  chuoi('phieuThamChieu', 'Phiếu tham chiếu', 1000),
  chuoi('ghiChu', 'Ghi chú', 1000),
  body('danhSachKiemTra').isArray({ min: 1 }).withMessage('Danh sách kiểm tra không được để trống'),
  body('danhSachKiemTra.*.hangHoaId').isInt({ min: 1 }).withMessage('Dòng kiểm tra chưa chọn hàng hoá').toInt(),
  body('danhSachKiemTra.*.soLuongKiemTra').isInt({ min: 1 }).withMessage('Số lượng kiểm tra phải là số nguyên từ 1').toInt(),
  soNguyen('danhSachKiemTra.*.soLuongLo', 'Cỡ lô'),
  soNguyen('danhSachKiemTra.*.soLuongDat', 'Số lượng đạt'),
  soNguyen('danhSachKiemTra.*.soLuongSuaLai', 'Số lượng sửa lại'),
  soNguyen('danhSachKiemTra.*.soLuongHuy', 'Số lượng huỷ'),
  soNguyen('danhSachKiemTra.*.soLuongTraNCC', 'Số lượng trả nhà cung cấp'),
  chuoi('danhSachKiemTra.*.loaiLoi', 'Mô tả lỗi', 300),
];

export const suaPhieuQCValidator = [...idValidator, ...phieuQCValidator];
