// Q3 (v6) · Tổ trưởng lập / theo dõi phiếu đề nghị của TỔ MÌNH — US-TT-01, US-TT-02 (SRS Bước 3), F5.2, F5.6.
// Tài khoản mẫu totruong@demo.local thuộc Tổ May bọc; phiếu của "tổ khác" do Quản đốc lập cho Tổ Composite.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { api, auth } from './helpers/api.js';
import { tk, dm, dangNhapTatCa, taoHang } from './helpers/sanXuat.js';

after(() => sequelize.close());

const chon = (sql, replacements) => sequelize.query(sql, { type: QueryTypes.SELECT, replacements });
const demPhieu = async () => (await chon('SELECT COUNT(*) AS n FROM dbo.PhieuDeNghi'))[0].n;
const lap = (than, token = tk.TO_TRUONG) => api().post('/api/phieudenghi').set(auth(token)).send({ khoXuatId: dm.kho, ...than });
const sua = (id, than, token = tk.TO_TRUONG) => api().put(`/api/phieudenghi/${id}`).set(auth(token)).send(than);
const xem = (duong, token = tk.TO_TRUONG) => api().get(duong).set(auth(token));

async function nhapMua(hangHoaId, soLuong, donGia) {
  const res = await api().post('/api/phieunhapxuat').set(auth(tk.THU_KHO))
    .send({ loaiPhieu: 'NHAP_MUA', danhSachHang: [{ hangHoaId, soLuong, donGia }] });
  assert.equal(res.status, 201, res.body.message);
}
// Thủ kho duyệt + hoàn tất
async function xuatXong(resLap) {
  assert.equal(resLap.status, 201, resLap.body.message);
  assert.equal((await api().put(`/api/phieudenghi/${resLap.body.id}/duyet`).set(auth(tk.THU_KHO)).send({})).status, 200);
  const res = await api().put(`/api/phieudenghi/${resLap.body.id}/hoantat`).set(auth(tk.THU_KHO));
  assert.equal(res.status, 200, res.body.message);
  return res.body;
}

let vai, gocComp, choComp;
before(async () => {
  await dangNhapTatCa(); // MỘT hook: hai before cấp gốc không chờ nhau → dữ liệu dựng trước khi có token
  vai = await taoHang('VT-TT-VAI', 'VAT_TU', 'Met');
  await nhapMua(vai, 300, 11000);
  // Phiếu của TỔ KHÁC (Tổ Composite) do Quản đốc lập: một đã xuất, một còn chờ duyệt
  gocComp = await xuatXong(await lap({ loaiPhieu: 'XUAT_NVL', toSanXuatId: dm.toComp, danhSachHang: [{ hangHoaId: vai, slCan: 20 }] }, tk.QUAN_DOC));
  choComp = (await lap({ loaiPhieu: 'XUAT_NVL', toSanXuatId: dm.toComp, danhSachHang: [{ hangHoaId: vai, slCan: 3 }] }, tk.QUAN_DOC)).body;
});

describe('US-TT-01 · Tổ trưởng lập phiếu đề nghị cho tổ mình', () => {
  let goc;

  it('US-TT-01 AC1 · lập phiếu Xuất NVL, KHÔNG chọn bộ phận → PDNX Chờ duyệt, bộ phận = tổ của tài khoản, người tạo = tổ trưởng', async () => {
    const res = await lap({ loaiPhieu: 'XUAT_NVL', lyDo: 'Bọc 40 lưng ghế', danhSachHang: [{ hangHoaId: vai, slCan: 30 }] });
    assert.equal(res.status, 201, res.body.message);
    assert.match(res.body.maPhieu, /^PDNX-\d{4}$/);
    assert.deepEqual([res.body.trangThai, res.body.toSanXuat.tenTo, res.body.nguoiTao.hoTen], ['CHO_DUYET', 'Tổ May bọc', 'Tổ trưởng May bọc']);
    goc = await xuatXong(res); // để các ca sau trả lại / xuất bù
  });

  it('US-TT-01 AC2 · trả lại 5 m từ phiếu đã xuất của tổ mình → PDTL nối phiếu gốc; hoàn tất rồi xuất bù được', async () => {
    const tl = await lap({ loaiPhieu: 'TRA_LAI_SX', phieuXuatGocId: goc.id, lyDo: 'Vải loang màu', danhSachHang: [{ hangHoaId: vai, slCan: 5 }] });
    assert.equal(tl.status, 201, tl.body.message);
    assert.match(tl.body.maPhieu, /^PDTL-\d{4}$/);
    assert.deepEqual([tl.body.phieuXuatGoc.maPhieu, tl.body.toSanXuat.tenTo], [goc.maPhieu, 'Tổ May bọc']);
    const tlXong = await xuatXong(tl);
    const bu = await lap({ loaiPhieu: 'XUAT_NVL', phieuTraLaiId: tlXong.id, danhSachHang: [{ hangHoaId: vai, slCan: 5 }] });
    assert.equal(bu.status, 201, bu.body.message);
    assert.equal(bu.body.phieuTraLai.maPhieu, tlXong.maPhieu);
  });

  it('US-TT-01 AC3 · loại phiếu khác (xuất bán, điều chuyển, nhập NVL) → 403, không lưu', async () => {
    const truoc = await demPhieu();
    for (const loaiPhieu of ['XUAT_BAN', 'XUAT_DIEU_CHUYEN', 'NHAP_NVL']) {
      const res = await lap({ loaiPhieu, danhSachHang: [{ hangHoaId: vai, slCan: 1 }] });
      assert.deepEqual([res.status, res.body.message], [403, 'Tổ trưởng chỉ lập phiếu xuất NVL hoặc trả lại hàng lỗi'], loaiPhieu);
    }
    assert.equal(await demPhieu(), truoc);
  });

  it('US-TT-01 AC4 · chọn bộ phận là tổ khác → 403, không âm thầm đổi về tổ mình', async () => {
    const truoc = await demPhieu();
    const res = await lap({ loaiPhieu: 'XUAT_NVL', toSanXuatId: dm.toComp, danhSachHang: [{ hangHoaId: vai, slCan: 1 }] });
    assert.deepEqual([res.status, res.body.message], [403, 'Tổ trưởng chỉ lập phiếu cho tổ của mình']);
    assert.equal(await demPhieu(), truoc);
  });

  it('US-TT-01 AC5 · trả lại hàng từ phiếu xuất của tổ khác → 403', async () => {
    const res = await lap({ loaiPhieu: 'TRA_LAI_SX', phieuXuatGocId: gocComp.id, lyDo: 'Lỗi', danhSachHang: [{ hangHoaId: vai, slCan: 1 }] });
    assert.deepEqual([res.status, res.body.message], [403, 'Phiếu liên kết thuộc tổ khác — tổ trưởng chỉ trả lại / xuất bù hàng của tổ mình']);
  });

  it('US-TT-01 AC6 · duyệt / từ chối / hoàn tất phiếu (kể cả của tổ mình) → 403', async () => {
    const p = (await lap({ loaiPhieu: 'XUAT_NVL', danhSachHang: [{ hangHoaId: vai, slCan: 1 }] })).body;
    for (const [pt, duong] of [['put', 'duyet'], ['put', 'tuchoi'], ['put', 'hoantat']]) {
      assert.equal((await api()[pt](`/api/phieudenghi/${p.id}/${duong}`).set(auth(tk.TO_TRUONG)).send({})).status, 403, duong);
    }
    assert.equal((await xem(`/api/phieudenghi/${p.id}`)).body.trangThai, 'CHO_DUYET');
  });
});

describe('US-TT-02 · Tổ trưởng theo dõi phiếu của tổ mình', () => {
  it('US-TT-02 AC1 · danh sách chỉ có phiếu của tổ mình — kể cả phiếu Quản đốc lập cho tổ; tìm tên tổ khác ra rỗng', async () => {
    const quanDocLap = (await lap({ loaiPhieu: 'XUAT_NVL', toSanXuatId: dm.toMay, danhSachHang: [{ hangHoaId: vai, slCan: 2 }] }, tk.QUAN_DOC)).body;
    const ds = (await xem('/api/phieudenghi?limit=100')).body.data;
    assert.ok(ds.length >= 4);
    assert.ok(ds.every((p) => p.toSanXuat?.tenTo === 'Tổ May bọc'));
    assert.ok(ds.some((p) => p.id === quanDocLap.id));
    assert.ok(!ds.some((p) => [gocComp.id, choComp.id].includes(p.id)));
    assert.equal((await xem('/api/phieudenghi?keyword=Composite')).body.total, 0);
  });

  it('US-TT-02 AC2 · sửa phiếu Chờ duyệt của tổ mình → được; theo dõi phiếu đã xuất của tổ → thấy số đã trả', async () => {
    const p = (await lap({ loaiPhieu: 'XUAT_NVL', danhSachHang: [{ hangHoaId: vai, slCan: 4 }] })).body;
    const res = await sua(p.id, { danhSachHang: [{ hangHoaId: vai, slCan: 6 }] });
    assert.equal(res.status, 200, res.body.message);
    assert.equal(res.body.danhSachHang[0].slCan, 6);
    const goc = (await xem('/api/phieudenghi?loaiPhieu=XUAT_NVL&trangThai=HOAN_THANH&limit=100')).body.data
      .find((x) => !x.phieuTraLaiId && x.danhSachHang[0].slCan === 30);
    const td = await xem(`/api/phieudenghi/${goc.id}/theo-doi`);
    assert.equal(td.status, 200, td.body.message);
    assert.equal(td.body.theoHang[0].daTra, 5);
  });

  it('US-TT-02 AC3 · xem / theo dõi / sửa phiếu của tổ khác → 403; sửa phiếu loại khác của tổ mình → 403', async () => {
    const cau = 'Tổ trưởng chỉ xem và sửa được phiếu của tổ mình';
    for (const duong of [`/api/phieudenghi/${gocComp.id}`, `/api/phieudenghi/${gocComp.id}/theo-doi`]) {
      const res = await xem(duong);
      assert.deepEqual([res.status, res.body.message], [403, cau], duong);
    }
    const s = await sua(choComp.id, { danhSachHang: [{ hangHoaId: vai, slCan: 9 }] });
    assert.deepEqual([s.status, s.body.message], [403, cau]);
    // Quản đốc lập phiếu XUẤT BÁN có bộ phận = Tổ May bọc: tổ trưởng thấy nhưng không sửa được
    const ban = (await lap({ loaiPhieu: 'XUAT_BAN', toSanXuatId: dm.toMay, danhSachHang: [{ hangHoaId: vai, slCan: 1 }] }, tk.QUAN_DOC)).body;
    assert.equal((await xem(`/api/phieudenghi/${ban.id}`)).status, 200);
    const suaBan = await sua(ban.id, { danhSachHang: [{ hangHoaId: vai, slCan: 2 }] });
    assert.deepEqual([suaBan.status, suaBan.body.message], [403, 'Tổ trưởng chỉ sửa phiếu xuất NVL hoặc trả lại hàng lỗi']);
    assert.equal((await api().put(`/api/phieudenghi/${ban.id}/tuchoi`).set(auth(tk.THU_KHO)).send({ lyDo: 'Phiếu thử' })).status, 200);
  });

  it('US-TT-02 AC4 · API ngoài phạm vi → 403; được đọc hàng hoá (KHÔNG có giá vốn), kho, tổ, thông tin công ty', async () => {
    const ngoaiPhamVi = ['/api/tonkho', '/api/dashboard', '/api/lenhsx', '/api/khsx', '/api/bom', '/api/qaqc',
      '/api/doitac', '/api/phieunhapxuat', '/api/auth/users'];
    for (const duong of ngoaiPhamVi) assert.equal((await xem(duong)).status, 403, duong);

    for (const duong of ['/api/kho', '/api/tosanxuat', '/api/cauhinh']) assert.equal((await xem(duong)).status, 200, duong);
    const hang = await xem('/api/hanghoa');
    assert.equal(hang.status, 200);
    assert.ok(hang.body.length > 0 && hang.body.every((h) => !('giaVon' in h)), 'tổ trưởng không xem giá vốn');
    assert.ok('giaVon' in (await xem('/api/hanghoa', tk.QUAN_DOC)).body[0], 'vai trò khác vẫn thấy giá vốn');
  });
});
