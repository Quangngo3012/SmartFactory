// Dựng nhanh dữ liệu cho kiểm thử MOD-4 qua chính API (hàng hoá → BOM → tồn → kế hoạch đã duyệt → lệnh → phiếu QC).
// Mỗi ca tự tạo mã riêng: KHÔNG đổi trạng thái bản ghi mẫu — test_schema.sql so số với dữ liệu mẫu nguyên bản.
import assert from 'node:assert/strict';
import { QueryTypes } from 'sequelize';
import sequelize from '../../config/db.js';
import { api, auth, dangNhap, TK } from './api.js';

export const tk = {};
// Id danh mục mẫu (sample_data.sql) — tổ / kho gắn vào chứng từ bằng khoá ngoại (S4) nên API nhận id, không nhận tên
export const dm = {};
export async function dangNhapTatCa() {
  for (const [vaiTro, email] of Object.entries(TK)) tk[vaiTro] = await dangNhap(email);
  const [ids] = await sequelize.query(`SELECT
      (SELECT Id FROM dbo.ToSanXuat WHERE maTo = 'TO-MAY') AS toMay,
      (SELECT Id FROM dbo.ToSanXuat WHERE maTo = 'TO-COMP') AS toComp,
      (SELECT Id FROM dbo.Kho WHERE maKho = 'KHO-DA') AS kho`, { type: QueryTypes.SELECT });
  Object.assign(dm, ids);
}

export async function taoHang(ma, loaiHangHoa = 'VAT_TU', donViTinh = 'Cái') {
  const res = await api().post('/api/hanghoa').set(auth(tk.ADMIN))
    .send({ maHangHoa: ma, tenHangHoa: `Hàng thử ${ma}`, loaiHangHoa, donViTinh });
  assert.equal(res.status, 201, res.body.message);
  return res.body.id;
}

export async function taoBOM(thanhPhamId, danhSachVatTu) {
  const res = await api().post('/api/bom').set(auth(tk.QUAN_DOC)).send({ thanhPhamId, danhSachVatTu });
  assert.ok([200, 201].includes(res.status), res.body.message);
}

export async function nhapTon(hangHoaId, soLuong) {
  const res = await api().post('/api/phieunhapxuat').set(auth(tk.THU_KHO))
    .send({ loaiPhieu: 'NHAP_MUA', danhSachHang: [{ hangHoaId, soLuong, donGia: 1000 }] });
  assert.equal(res.status, 201, res.body.message);
}

// Thành phẩm có BOM 1 dòng vật tư (đo bằng Met) + tồn vật tư → đủ để quan sát số "đã cam kết"
export async function taoThanhPhamCoBOM(ma, { dinhMuc = 0.5, tonVatTu = 100 } = {}) {
  const tp = await taoHang(`TP-${ma}`, 'THANH_PHAM');
  const vt = await taoHang(`VT-${ma}`, 'VAT_TU', 'Met');
  await taoBOM(tp, [{ vatTuId: vt, soLuong: dinhMuc }]);
  if (tonVatTu) await nhapTon(vt, tonVatTu);
  return { tp, vt, maVatTu: `VT-${ma}` };
}

export async function lapKeHoach(thanhPhamId, soLuong, trangThai = 'CHO_DUYET') {
  const res = await api().post('/api/khsx').set(auth(tk.QUAN_DOC))
    .send({ toSanXuatId: dm.toMay, trangThai, danhSachThanhPham: [{ thanhPhamId, soLuong }] });
  assert.equal(res.status, 201, res.body.message);
  return res.body;
}

export async function keHoachDaDuyet(thanhPhamId, soLuong) {
  const kh = await lapKeHoach(thanhPhamId, soLuong);
  const res = await api().patch(`/api/khsx/${kh.id}/status`).set(auth(tk.ADMIN)).send({ trangThai: 'DA_DUYET' });
  assert.equal(res.status, 200, res.body.message);
  return res.body;
}

export const phatLenh = (than, token = tk.QUAN_DOC) => api().post('/api/lenhsx').set(auth(token)).send(than);
export const capNhatTienDo = (lenhId, capNhat, token = tk.QUAN_DOC) =>
  api().patch(`/api/lenhsx/${lenhId}/tiendo`).set(auth(token)).send({ capNhat });
export const doiTrangThaiLenh = (lenhId, trangThai, token = tk.QUAN_DOC) =>
  api().patch(`/api/lenhsx/${lenhId}/trangthai`).set(auth(token)).send({ trangThai });
export const xemLenh = (lenhId, token = tk.QUAN_DOC) => api().get(`/api/lenhsx/${lenhId}`).set(auth(token));

// Lệnh đơn gấp (không kế hoạch) đã báo tiến độ `daLam`
export async function lenhDaLam(sanPhamId, yeuCau, daLam) {
  const res = await phatLenh({ toSanXuatId: dm.toMay, danhSachSanPham: [{ sanPhamId, soLuongYeuCau: yeuCau }] });
  assert.equal(res.status, 201, res.body.message);
  if (daLam) assert.equal((await capNhatTienDo(res.body.id, [{ sanPhamId, soLuongDaLam: daLam }])).status, 200);
  return res.body;
}

// Phiếu QC đầu ra 1 dòng gắn lệnh
export const qcDauRa = (lenhSanXuatId, hangHoaId, { kiem, dat = 0, sua = 0, huy = 0, ketQua }, token = tk.QA_QC) =>
  api().post('/api/qaqc').set(auth(token)).send({
    loaiKiemDinh: 'DAU_RA', hinhThucKiem: 'TOAN_BO', lenhSanXuatId,
    ketQua: ketQua ?? (sua + huy === 0 ? 'DAT' : dat === 0 ? 'KHONG_DAT' : 'DUYET_MOT_PHAN'),
    danhSachKiemTra: [{ hangHoaId, soLuongKiemTra: kiem, soLuongDat: dat, soLuongSuaLai: sua, soLuongHuy: huy }],
  });

// "Đã cam kết" của một vật tư nhìn từ một kế hoạch mới (bóc tách 1 thành phẩm)
export async function daCamKet(thanhPhamId, maVatTu) {
  const res = await api().post('/api/khsx/boc-tach').set(auth(tk.QUAN_DOC))
    .send({ danhSachThanhPham: [{ thanhPhamId, soLuong: 1 }] });
  assert.equal(res.status, 200, res.body.message);
  return res.body.bangVatTuCanThiet.find((d) => d.vatTu.maHangHoa === maVatTu).daCamKet;
}

export const soCuaDong = (lenh) => lenh.danhSachSanPham.map((d) => ({
  yeuCau: d.soLuongYeuCau, daLam: d.soLuongDaLam, dat: d.soLuongDat, huy: d.soLuongHuy, suaLai: d.soLuongSuaLai,
}));
