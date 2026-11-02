// Sổ đăng ký model Sequelize. Model phải KHỚP bảng có sẵn trong DATN/sql/schema.sql (SRS D1) —
// tests/nen.test.js tự đối chiếu cột của mọi model đăng ký ở đây với INFORMATION_SCHEMA.
//
// Mỗi module khi chuyển sang SQL thêm model của mình (bước "CSDL" trong SRS 0.6).
// Model nào cần quan hệ thì khai báo hàm tĩnh lienKet(models) — gọi một lần ở cuối file này.
import sequelize from '../config/db.js';
import NguoiDung from './NguoiDung.js'; // MOD-1
import HangHoa from './HangHoa.js';     // MOD-2
import { Kho, ToSanXuat, DoiTac, CauHinhHeThong } from './DanhMuc.js'; // MOD-2
import {
  PhieuNhapXuat, PhieuNhapXuatChiTiet, TonKho, TheKho, lienKetKho,
} from './NhapXuatTon.js'; // MOD-5
import {
  DinhMucBOM, DinhMucBOMChiTiet, KeHoachSanXuat, KHSXThanhPham, KHSXVatTu, KHSXNhuCau, lienKetBomKeHoach,
} from './BomKeHoach.js'; // MOD-3
import {
  LenhSanXuat, LenhSXSanPham, KiemTraChatLuong, QCChiTiet, QCPhieuKhoSinhRa, lienKetSanXuatQC,
} from './SanXuatQC.js'; // MOD-4
import PhieuDeNghi, { PhieuDeNghiChiTiet, lienKetPhieuDeNghi } from './PhieuDeNghi.js'; // MOD-5 (MOD-4 đọc phần đầu phiếu)

const models = {
  NguoiDung, HangHoa, Kho, ToSanXuat, DoiTac, CauHinhHeThong,
  PhieuNhapXuat, PhieuNhapXuatChiTiet, TonKho, TheKho,
  DinhMucBOM, DinhMucBOMChiTiet, KeHoachSanXuat, KHSXThanhPham, KHSXVatTu, KHSXNhuCau,
  LenhSanXuat, LenhSXSanPham, KiemTraChatLuong, QCChiTiet, QCPhieuKhoSinhRa, PhieuDeNghi, PhieuDeNghiChiTiet,
};

for (const model of Object.values(models)) {
  if (typeof model.lienKet === 'function') model.lienKet(models);
}
lienKetKho(models);
lienKetBomKeHoach(models);
lienKetSanXuatQC(models);
lienKetPhieuDeNghi(models);

export { sequelize };
export default models;
