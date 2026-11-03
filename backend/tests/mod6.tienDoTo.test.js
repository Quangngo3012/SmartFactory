// Q3 (v6) · Tiến độ tổ — US-TT-03 (SRS Bước 3), F6.4 GET /api/dashboard/tien-do-to. Chỉ đọc: tổ trưởng không báo tiến độ.
// Chạy SAU mod6.baoCao (ca K4 trên toàn CSDL đã xong) — các ca ở đây tự tạo lệnh / phiếu riêng.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import sequelize from '../config/db.js';
import { api, auth } from './helpers/api.js';
import {
  tk, dm, dangNhapTatCa, taoThanhPhamCoBOM, keHoachDaDuyet, phatLenh, capNhatTienDo, qcDauRa,
} from './helpers/sanXuat.js';

after(() => sequelize.close());
before(dangNhapTatCa);

const tienDo = (token = tk.TO_TRUONG, query = '') => api().get(`/api/dashboard/tien-do-to${query}`).set(auth(token));
// Tổ trưởng lập → Thủ kho duyệt + hoàn tất
async function diHet(than) {
  const lap = await api().post('/api/phieudenghi').set(auth(tk.TO_TRUONG)).send({ khoXuatId: dm.kho, ...than });
  assert.equal(lap.status, 201, lap.body.message);
  assert.equal((await api().put(`/api/phieudenghi/${lap.body.id}/duyet`).set(auth(tk.THU_KHO)).send({})).status, 200);
  const xong = await api().put(`/api/phieudenghi/${lap.body.id}/hoantat`).set(auth(tk.THU_KHO));
  assert.equal(xong.status, 200, xong.body.message);
  return xong.body;
}

describe('US-TT-03 · Tổ trưởng xem tiến độ tổ mình', () => {
  let sp, lenhMay, lenhComp, truoc, traLai;
  before(async () => {
    truoc = (await tienDo()).body.soLieu;
    sp = await taoThanhPhamCoBOM('TT03', { tonVatTu: 50 });
    // Lệnh của Tổ May bọc: yêu cầu 20, tổ làm 12, QC đạt 8 + huỷ 1 + sửa lại 1 (QC kiểm 10)
    lenhMay = (await phatLenh({ keHoachId: (await keHoachDaDuyet(sp.tp, 20)).id, ngayYeuCau: '2026-01-15' })).body;
    assert.equal((await capNhatTienDo(lenhMay.id, [{ sanPhamId: sp.tp, soLuongDaLam: 12 }])).status, 200);
    assert.equal((await qcDauRa(lenhMay.id, sp.tp, { kiem: 10, dat: 8, sua: 1, huy: 1 })).status, 201);
    // Lệnh đơn gấp của TỔ KHÁC — không được lẫn vào
    lenhComp = (await phatLenh({ toSanXuatId: dm.toComp, danhSachSanPham: [{ sanPhamId: sp.tp, soLuongYeuCau: 7 }] })).body;
    // Tổ nhận 10 m vật tư, trả lại 3 m lỗi → 3 m nằm cách ly chờ QC
    const goc = await diHet({ loaiPhieu: 'XUAT_NVL', danhSachHang: [{ hangHoaId: sp.vt, slCan: 10 }] });
    traLai = await diHet({ loaiPhieu: 'TRA_LAI_SX', phieuXuatGocId: goc.id, lyDo: 'Rách mép', danhSachHang: [{ hangHoaId: sp.vt, slCan: 3 }] });
  });

  it('US-TT-03 AC1 · lệnh đang mở của tổ: yêu cầu / đã làm / QC đạt / huỷ / sửa lại + % theo lệnh; thẻ số đếm đúng', async () => {
    const res = await tienDo();
    assert.equal(res.status, 200, res.body.message);
    assert.equal(res.body.to.tenTo, 'Tổ May bọc');
    const l = res.body.lenhDangMo.find((x) => x.id === lenhMay.id);
    assert.ok(l, 'có lệnh của tổ');
    assert.deepEqual([l.maLenh, l.keHoach.maKeHoach, l.trangThai], [lenhMay.maLenh, lenhMay.keHoach.maKeHoach, 'DANG_THUC_HIEN']);
    const d = l.danhSachSanPham[0];
    assert.deepEqual([d.sanPham.maHangHoa, d.soLuongYeuCau, d.soLuongDaLam, d.soLuongDat, d.soLuongHuy, d.soLuongSuaLai],
      ['TP-TT03', 20, 12, 8, 1, 1]);
    assert.deepEqual([l.phanTramDaLam, l.phanTramDat], [60, 40]);
    assert.ok(!res.body.lenhDangMo.some((x) => x.id === lenhComp.id), 'không có lệnh tổ khác');
    assert.equal(res.body.soLieu.lenhDangLam, truoc.lenhDangLam + 1);
    assert.ok(res.body.soLieu.phieuChoDuyet >= 0 && res.body.soLieu.lenhChoQC >= 0 && res.body.soLieu.lenhHoanThanhThang >= 0);
  });

  it('US-TT-03 AC2 · lệnh quá hạn được đánh dấu; phiếu trả lại đã nhập cách ly hiện số còn chờ QC', async () => {
    const res = (await tienDo()).body;
    assert.equal(res.lenhDangMo.find((x) => x.id === lenhMay.id).quaHan, true, 'hạn 15/01/2026 đã qua');
    const tl = res.phieuGanDay.find((p) => p.id === traLai.id);
    assert.ok(tl, 'phiếu trả lại vừa lập nằm trong 8 phiếu gần nhất');
    assert.equal(tl.choQC, 3);
    assert.ok(res.phieuGanDay.every((p) => p.loaiPhieu !== 'TRA_LAI_SX' || p.trangThai === 'HOAN_THANH' || p.choQC === null));
  });

  it('US-TT-03 AC3 · tổ trưởng gửi ?toSanXuatId= của tổ khác → máy chủ bỏ qua, vẫn chỉ trả tổ mình', async () => {
    const res = await tienDo(tk.TO_TRUONG, `?toSanXuatId=${dm.toComp}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.to.tenTo, 'Tổ May bọc');
    assert.ok(!res.body.lenhDangMo.some((x) => x.id === lenhComp.id));
  });

  it('US-TT-03 AC4 · tổ trưởng báo tiến độ / đổi trạng thái / xem chi tiết lệnh → 403', async () => {
    const tienDoLenh = await api().patch(`/api/lenhsx/${lenhMay.id}/tiendo`).set(auth(tk.TO_TRUONG))
      .send({ capNhat: [{ sanPhamId: sp.tp, soLuongDaLam: 20 }] });
    assert.equal(tienDoLenh.status, 403);
    assert.equal((await api().patch(`/api/lenhsx/${lenhMay.id}/trangthai`).set(auth(tk.TO_TRUONG)).send({ trangThai: 'DA_HUY' })).status, 403);
    assert.equal((await api().get(`/api/lenhsx/${lenhMay.id}`).set(auth(tk.TO_TRUONG))).status, 403);
    assert.equal((await tienDo()).body.lenhDangMo.find((x) => x.id === lenhMay.id).danhSachSanPham[0].soLuongDaLam, 12);
  });

  it('US-TT-03 AC5 · Quản đốc / Quản trị: chọn tổ bằng ?toSanXuatId=; thiếu → 400, tổ không có → 404; Thủ kho, QA/QC → 403', async () => {
    const comp = await tienDo(tk.QUAN_DOC, `?toSanXuatId=${dm.toComp}`);
    assert.equal(comp.status, 200);
    assert.equal(comp.body.to.tenTo, 'Tổ Composite');
    assert.ok(comp.body.lenhDangMo.some((x) => x.id === lenhComp.id));
    const thieu = await tienDo(tk.ADMIN);
    assert.deepEqual([thieu.status, thieu.body.message], [400, 'Vui lòng chọn tổ sản xuất']);
    const khongCo = await tienDo(tk.ADMIN, '?toSanXuatId=999999');
    assert.deepEqual([khongCo.status, khongCo.body.message], [404, 'Không tìm thấy tổ sản xuất']);
    for (const vaiTro of ['THU_KHO', 'QA_QC']) assert.equal((await tienDo(tk[vaiTro], `?toSanXuatId=${dm.toMay}`)).status, 403, vaiTro);
    assert.equal((await api().get('/api/dashboard/tien-do-to')).status, 401);
  });
});
