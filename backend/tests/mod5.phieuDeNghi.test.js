// MOD-5 · Phiếu đề nghị xuất / nhập, hàng trả lại vào cách ly, xuất bù — US-QD-06, US-TK-03, TK-04, TK-05 (SRS Bước 3), F5.2–F5.6.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { api, auth } from './helpers/api.js';
import { tk, dm, dangNhapTatCa, taoHang } from './helpers/sanXuat.js';

after(() => sequelize.close());
before(dangNhapTatCa);

const chon = (sql, replacements) => sequelize.query(sql, { type: QueryTypes.SELECT, replacements });
const cho = (ms) => new Promise((r) => setTimeout(r, ms));
const ton = async (id) => (await chon(`SELECT soLuong, giaTriTon, donGiaBinhQuan, soLuongCachLy, giaTriCachLy
  FROM dbo.TonKho WHERE hangHoaId = :id`, { id }))[0];
const soPhieuKho = async (maPhieu) => (await chon('SELECT COUNT(*) AS n FROM dbo.PhieuNhapXuat WHERE phieuThamChieu = :ma', { ma: maPhieu }))[0].n;

async function nhapMua(hangHoaId, soLuong, donGia) {
  const res = await api().post('/api/phieunhapxuat').set(auth(tk.THU_KHO))
    .send({ loaiPhieu: 'NHAP_MUA', danhSachHang: [{ hangHoaId, soLuong, donGia }] });
  assert.equal(res.status, 201, res.body.message);
}
const lap = (than, token = tk.QUAN_DOC) => api().post('/api/phieudenghi').set(auth(token))
  .send({ toSanXuatId: dm.toMay, khoXuatId: dm.kho, nguoiDeNghi: 'Tổ trưởng May 1', ...than });
const sua = (id, than, token = tk.QUAN_DOC) => api().put(`/api/phieudenghi/${id}`).set(auth(token)).send(than);
const duyet = (id, danhSachHang = [], token = tk.THU_KHO) => api().put(`/api/phieudenghi/${id}/duyet`).set(auth(token)).send({ danhSachHang });
const tuChoi = (id, lyDo, token = tk.THU_KHO) => api().put(`/api/phieudenghi/${id}/tuchoi`).set(auth(token)).send({ lyDo });
const hoanTat = (id, token = tk.THU_KHO) => api().put(`/api/phieudenghi/${id}/hoantat`).set(auth(token));
const theoDoi = (id, token = tk.THU_KHO) => api().get(`/api/phieudenghi/${id}/theo-doi`).set(auth(token));
const xuatNVL = (hangHoaId, slCan, them = {}) => lap({ loaiPhieu: 'XUAT_NVL', danhSachHang: [{ hangHoaId, slCan }], ...them });
const traLai = (phieuXuatGocId, hangHoaId, slCan, them = {}) =>
  lap({ loaiPhieu: 'TRA_LAI_SX', phieuXuatGocId, lyDo: 'Vải loang màu', danhSachHang: [{ hangHoaId, slCan }], ...them });

// Lập → duyệt → hoàn tất; trả về phiếu đã hoàn tất (kèm phieuKho)
async function diHet(resLap, danhSachHang = []) {
  assert.equal(resLap.status, 201, resLap.body.message);
  assert.equal((await duyet(resLap.body.id, danhSachHang)).status, 200);
  const res = await hoanTat(resLap.body.id);
  assert.equal(res.status, 200, res.body.message);
  return res.body;
}

describe('US-QD-06 · Đề nghị xuất NVL và trả lại NVL lỗi', () => {
  let vai;
  before(async () => {
    vai = await taoHang('VT-QD06-VAI', 'VAT_TU', 'Met');
    await nhapMua(vai, 500, 11000);
  });

  it('US-QD-06 AC1 · lập phiếu Xuất NVL 50 m → PDNX-xxxx Chờ duyệt, chụp mã / tên / ĐVT, CHƯA động kho', async () => {
    const truoc = await ton(vai);
    const res = await xuatNVL(vai, 50, { lyDo: 'Sản xuất lô lưng ghế 90' });
    assert.equal(res.status, 201, res.body.message);
    assert.match(res.body.maPhieu, /^PDNX-\d{4}$/);
    assert.equal(res.body.trangThai, 'CHO_DUYET');
    assert.deepEqual([res.body.toSanXuat.tenTo, res.body.khoXuat.tenKho, res.body.khoNhap], ['Tổ May bọc', 'Kho Dĩ An Bình Dương', null]);
    assert.equal(res.body.nguoiTao.hoTen, 'Quản đốc xưởng');
    const d = res.body.danhSachHang[0];
    assert.deepEqual([d.hangHoaId, d.maHang, d.tenHang, d.dvt, d.slCan, d.thucXuat], [vai, 'VT-QD06-VAI', 'Hàng thử VT-QD06-VAI', 'Met', 50, 0]);
    assert.deepEqual(await ton(vai), truoc);

  });

  it('F5.2 · đổi tên mặt hàng trong danh mục → phiếu đã lập vẫn giữ tên lúc lập (phiếu in không đổi)', async () => {
    const hh = await taoHang('VT-QD06-DOITEN');
    const p = (await xuatNVL(hh, 1)).body;
    assert.equal((await api().put(`/api/hanghoa/${hh}`).set(auth(tk.ADMIN)).send({ tenHangHoa: 'Tên mới sau khi lập phiếu' })).status, 200);
    const xem = await api().get(`/api/phieudenghi/${p.id}`).set(auth(tk.QA_QC));
    assert.equal(xem.body.danhSachHang[0].tenHang, 'Hàng thử VT-QD06-DOITEN');
  });

  it('S4 · bộ phận (tổ) và kho là khoá ngoại: thiếu / sai / trùng theo loại phiếu → đúng câu, không lưu', async () => {
    const khoKhac = (await api().post('/api/kho').set(auth(tk.ADMIN)).send({ maKho: 'KHO-S4-PDN', tenKho: 'Kho thử S4' })).body.id;
    const dong = [{ hangHoaId: vai, slCan: 1 }];
    const ca = [
      [{ loaiPhieu: 'XUAT_NVL', toSanXuatId: null }, 'Vui lòng chọn tổ sản xuất'],
      [{ loaiPhieu: 'XUAT_NVL', toSanXuatId: 999999 }, 'Không tìm thấy tổ sản xuất'],
      [{ loaiPhieu: 'XUAT_NVL', khoXuatId: null }, 'Vui lòng chọn kho xuất'],
      [{ loaiPhieu: 'NHAP_NVL', khoXuatId: null }, 'Vui lòng chọn kho nhận hàng'],
      [{ loaiPhieu: 'XUAT_DIEU_CHUYEN' }, 'Vui lòng chọn kho nhập'],
      [{ loaiPhieu: 'XUAT_DIEU_CHUYEN', khoNhapId: dm.kho }, 'Kho nhập phải khác kho xuất'],
    ];
    const [{ n: truoc }] = await chon('SELECT COUNT(*) AS n FROM dbo.PhieuDeNghi');
    for (const [than, cau] of ca) {
      const res = await lap({ ...than, danhSachHang: dong });
      assert.deepEqual([res.status, res.body.message], [400, cau], JSON.stringify(than));
    }
    assert.equal((await chon('SELECT COUNT(*) AS n FROM dbo.PhieuDeNghi'))[0].n, truoc);

    // Điều chuyển đúng → có kho nhập; loại khác gửi kho nhập thì bỏ qua (CK_PDN_khoNhap); xuất bán không bắt buộc tổ
    const dc = await lap({ loaiPhieu: 'XUAT_DIEU_CHUYEN', khoNhapId: khoKhac, danhSachHang: dong });
    assert.deepEqual([dc.status, dc.body.khoNhap?.tenKho], [201, 'Kho thử S4'], dc.body.message);
    const ban = await lap({ loaiPhieu: 'XUAT_BAN', toSanXuatId: null, khoNhapId: khoKhac, danhSachHang: dong });
    assert.deepEqual([ban.status, ban.body.toSanXuatId, ban.body.khoNhapId], [201, null, null], ban.body.message);
    // Sửa phiếu: đổi tổ được; không gửi kho → giữ kho cũ; tìm theo tên tổ
    const doi = await sua(dc.body.id, { toSanXuatId: dm.toComp, danhSachHang: dong });
    assert.deepEqual([doi.status, doi.body.toSanXuat?.tenTo, doi.body.khoXuatId, doi.body.khoNhapId], [200, 'Tổ Composite', dm.kho, khoKhac]);
    const tim = await api().get('/api/phieudenghi?keyword=Composite&limit=100').set(auth(tk.THU_KHO));
    assert.ok(tim.body.data.some((p) => p.id === dc.body.id));
    assert.ok(tim.body.data.every((p) => p.toSanXuat?.tenTo === 'Tổ Composite'));
    for (const id of [dc.body.id, ban.body.id]) await tuChoi(id, 'Phiếu thử S4');
  });

  it('US-QD-06 AC2 · phiếu gốc đã xuất 50 m, trả 8 m "Vải loang màu" → PDTL-xxxx Chờ duyệt, nối với phiếu gốc', async () => {
    const goc = await diHet(await xuatNVL(vai, 50));
    const res = await traLai(goc.id, vai, 8);
    assert.equal(res.status, 201, res.body.message);
    assert.match(res.body.maPhieu, /^PDTL-\d{4}$/);
    assert.equal(res.body.trangThai, 'CHO_DUYET');
    assert.equal(res.body.lyDo, 'Vải loang màu');
    assert.equal(res.body.phieuXuatGoc.maPhieu, goc.maPhieu);
  });

  it('US-QD-06 AC3 · không có dòng hàng / dòng chưa chọn hàng / số ≤ 0 → 400 lỗi dữ liệu', async () => {
    assert.match((await lap({ loaiPhieu: 'XUAT_NVL', danhSachHang: [] })).body.message, /^Dữ liệu không hợp lệ.*Danh sách hàng không được để trống/);
    assert.match((await lap({ loaiPhieu: 'XUAT_NVL', danhSachHang: [{ slCan: 3 }] })).body.message, /Dòng hàng chưa chọn hàng hoá/);
    assert.match((await xuatNVL(vai, 0)).body.message, /Số lượng đề nghị phải lớn hơn 0/);
    assert.match((await lap({ loaiPhieu: 'LUNG_TUNG', danhSachHang: [{ hangHoaId: vai, slCan: 1 }] })).body.message, /Loại phiếu không hợp lệ/);
  });

  it('US-QD-06 AC4 · phiếu trả lại để trống lý do (hoặc không chọn phiếu gốc) → đúng câu', async () => {
    const goc = await diHet(await xuatNVL(vai, 10));
    for (const lyDo of ['', '   ', undefined]) {
      const res = await traLai(goc.id, vai, 1, { lyDo });
      assert.equal(res.status, 400);
      assert.equal(res.body.message, 'Phiếu trả lại phải ghi lý do / mô tả lỗi');
    }
    assert.equal((await traLai(undefined, vai, 1)).body.message, 'Phiếu trả lại phải chọn phiếu xuất NVL gốc');
  });

  it('US-QD-06 AC5 · đã xuất 50, đã/đang trả 45 → trả thêm 8 bị chặn đúng câu; mặt hàng không có trong phiếu gốc → 400', async () => {
    const goc = await diHet(await xuatNVL(vai, 50));
    const daXong = await traLai(goc.id, vai, 40);
    await diHet(daXong);                                   // 40 đã hoàn tất (vào cách ly)
    assert.equal((await traLai(goc.id, vai, 5)).status, 201); // 5 đang chờ
    const res = await traLai(goc.id, vai, 8);
    assert.equal(res.status, 400);
    assert.equal(res.body.message, '[VT-QD06-VAI] Hàng thử VT-QD06-VAI: trả 8 vượt số còn trả được 5 (đã xuất 50, đã/đang trả 45)');

    const khac = await taoHang('VT-QD06-KHAC');
    const ngoai = await traLai(goc.id, khac, 1);
    assert.equal(ngoai.body.message, `[VT-QD06-KHAC] Hàng thử VT-QD06-KHAC không có trong phiếu ${goc.maPhieu}`);
  });

  it('US-QD-06 AC6 · phiếu gốc chưa hoàn tất xuất kho → đúng câu', async () => {
    const goc = await xuatNVL(vai, 10);
    const res = await traLai(goc.body.id, vai, 1);
    assert.equal(res.status, 400);
    assert.equal(res.body.message, `Phiếu ${goc.body.maPhieu} chưa hoàn tất xuất kho — chưa có hàng để trả lại`);
  });
});

describe('US-TK-03 · Duyệt / từ chối phiếu đề nghị', () => {
  let vai;
  before(async () => {
    vai = await taoHang('VT-TK03-VAI', 'VAT_TU', 'Met');
    await nhapMua(vai, 200, 11000);
  });

  it('US-TK-03 AC1 · đề nghị 50, ghi thực xuất 45 rồi duyệt → Đã duyệt, người + ngày duyệt; tồn CHƯA đổi', async () => {
    const p = (await xuatNVL(vai, 50)).body;
    const truoc = await ton(vai);
    const res = await duyet(p.id, [{ thucXuat: 45 }]);
    assert.equal(res.status, 200, res.body.message);
    assert.equal(res.body.trangThai, 'DA_DUYET');
    assert.equal(res.body.nguoiDuyet.hoTen, 'Thủ kho Dĩ An');
    assert.ok(Math.abs(new Date(res.body.ngayDuyet) - Date.now()) < 60_000);
    assert.equal(res.body.danhSachHang[0].thucXuat, 45);
    assert.deepEqual(await ton(vai), truoc);
  });

  it('US-TK-03 AC2 · từ chối kèm lý do → Từ chối, không động kho, KHÔNG tính vào hạn mức trả lại', async () => {
    const goc = await diHet(await xuatNVL(vai, 10));
    const tl = (await traLai(goc.id, vai, 10)).body;
    assert.equal((await traLai(goc.id, vai, 1)).status, 400, 'đang chờ trả 10/10 → hết hạn mức');
    const truoc = await ton(vai);
    const res = await tuChoi(tl.id, 'Tổ báo nhầm, vải không lỗi');
    assert.equal(res.status, 200, res.body.message);
    assert.equal(res.body.trangThai, 'TU_CHOI');
    assert.match(res.body.ghiChu, /Từ chối: Tổ báo nhầm, vải không lỗi/);
    assert.deepEqual(await ton(vai), truoc);
    assert.equal((await traLai(goc.id, vai, 10)).status, 201, 'phiếu bị từ chối không còn chiếm hạn mức');
  });

  it('US-TK-03 AC3 · phiếu Đã duyệt / Hoàn thành → duyệt lần nữa bị từ chối đúng câu', async () => {
    const p = (await xuatNVL(vai, 5)).body;
    assert.equal((await duyet(p.id)).status, 200);
    assert.equal((await duyet(p.id)).body.message, 'Phiếu không ở trạng thái chờ duyệt');
    assert.equal((await hoanTat(p.id)).status, 200);
    assert.equal((await duyet(p.id)).body.message, 'Phiếu không ở trạng thái chờ duyệt');
  });

  it('US-TK-03 AC4 · phiếu Hoàn thành → từ chối bị chặn đúng câu', async () => {
    const p = await diHet(await xuatNVL(vai, 3));
    const res = await tuChoi(p.id, 'muộn');
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Không thể từ chối phiếu đã hoàn thành');
  });

  it('US-TK-03 AC5 🔧 · QA/QC, Quản đốc gọi duyệt / từ chối / hoàn tất (kể cả gọi thẳng API) → 403', async () => {
    const p = (await xuatNVL(vai, 2)).body;
    for (const vaiTro of ['QA_QC', 'QUAN_DOC']) {
      assert.equal((await duyet(p.id, [], tk[vaiTro])).status, 403, `duyệt — ${vaiTro}`);
      assert.equal((await tuChoi(p.id, 'x', tk[vaiTro])).status, 403, `từ chối — ${vaiTro}`);
      assert.equal((await hoanTat(p.id, tk[vaiTro])).status, 403, `hoàn tất — ${vaiTro}`);
    }
    // QA/QC chỉ ĐỌC (chọn phiếu khi kiểm hàng xuất kho), không lập được
    assert.equal((await api().get('/api/phieudenghi?loaiPhieu=XUAT_NVL').set(auth(tk.QA_QC))).status, 200);
    assert.equal((await theoDoi(p.id, tk.QA_QC)).status, 200);
    assert.equal((await lap({ loaiPhieu: 'XUAT_NVL', danhSachHang: [{ hangHoaId: vai, slCan: 1 }] }, tk.QA_QC)).status, 403);
  });
});

describe('US-TK-04 · Hoàn tất phiếu đề nghị — ghi kho', () => {
  let vai, vit, logo;
  before(async () => {
    vai = await taoHang('VT-TK04-VAI', 'VAT_TU', 'Met');
    vit = await taoHang('VT-TK04-VIT');
    logo = await taoHang('VT-TK04-LOGO');
    await nhapMua(vai, 100, 11000);
    await nhapMua(vit, 100, 150);
    await nhapMua(logo, 3, 6500);
  });

  it('US-TK-04 AC1 · thực xuất 45 → MỘT transaction: trừ 45 theo bình quân, thẻ kho, phiếu kho tham chiếu PDNX → Hoàn thành', async () => {
    const lapRes = await xuatNVL(vai, 50);
    const res = await diHet(lapRes, [{ thucXuat: 45 }]);
    assert.equal(res.trangThai, 'HOAN_THANH');
    assert.match(res.phieuKho.maPhieu, /^PX-\d{4,}$/);
    assert.equal(res.phieuKho.loaiPhieu, 'XUAT_SAN_XUAT');
    assert.deepEqual(await ton(vai), { soLuong: 55, giaTriTon: 605000, donGiaBinhQuan: 11000, soLuongCachLy: 0, giaTriCachLy: 0 });

    const [pk] = await chon('SELECT * FROM dbo.PhieuNhapXuat WHERE Id = :id', { id: res.phieuKho.id });
    assert.deepEqual([pk.phieuThamChieu, pk.toSanXuatId, pk.doiTac, pk.nguoiThucHien], [res.maPhieu, dm.toMay, 'Tổ May bọc', 2]);
    const [the] = await chon('SELECT * FROM dbo.TheKho WHERE phieuId = :id', { id: res.phieuKho.id });
    assert.deepEqual([the.loaiGiaoDich, the.soLuongGiaoDich, the.tonTruoc, the.tonSau, the.donGiaVon, the.loaiTon],
      ['XUAT', 45, 100, 55, 11000, 'THUONG']);
  });

  it('US-TK-04 AC2 · dòng chưa ghi thực xuất (= 0) → dùng số đề nghị', async () => {
    const truoc = (await ton(vit)).soLuong;
    await diHet(await xuatNVL(vit, 12));
    assert.equal((await ton(vit)).soLuong, truoc - 12);
  });

  it('US-TK-04 AC3 · 3 dòng, dòng 3 thiếu tồn → đúng câu, rollback TOÀN BỘ, phiếu vẫn Đã duyệt', async () => {
    const p = await lap({ loaiPhieu: 'XUAT_NVL', danhSachHang: [{ hangHoaId: vai, slCan: 5 }, { hangHoaId: vit, slCan: 5 }, { hangHoaId: logo, slCan: 8 }] });
    assert.equal((await duyet(p.body.id)).status, 200);
    const truoc = [await ton(vai), await ton(vit)];
    const res = await hoanTat(p.body.id);
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Hàng hoá [VT-TK04-LOGO] Hàng thử VT-TK04-LOGO không đủ tồn kho (Hiện có: 3, Cần: 8)');
    assert.deepEqual([await ton(vai), await ton(vit)], truoc, 'dòng 1, 2 không bị trừ');
    assert.equal(await soPhieuKho(p.body.maPhieu), 0, 'không sinh phiếu kho');
    assert.equal((await api().get(`/api/phieudenghi/${p.body.id}`).set(auth(tk.THU_KHO))).body.trangThai, 'DA_DUYET');
  });

  it('US-TK-04 AC4 · Chờ duyệt → "Chỉ hoàn tất được phiếu đã duyệt"; đã Hoàn thành → "Phiếu đã hoàn tất", không trừ kho lần hai', async () => {
    const choDuyet = (await xuatNVL(vit, 1)).body;
    assert.equal((await hoanTat(choDuyet.id)).body.message, 'Chỉ hoàn tất được phiếu đã duyệt');
    const xong = await diHet(await xuatNVL(vit, 2));
    const truoc = await ton(vit);
    const lai = await hoanTat(xong.id);
    assert.equal(lai.status, 400);
    assert.equal(lai.body.message, 'Phiếu đã hoàn tất');
    assert.deepEqual(await ton(vit), truoc);
    assert.equal(await soPhieuKho(xong.maPhieu), 1);
  });

  it('US-TK-04 AC4 · bấm Hoàn tất hai lần CÙNG LÚC: lần sau chờ lần trước xong, thấy Hoàn thành → không trừ kho hai lần', async () => {
    const p = (await xuatNVL(vit, 4)).body;
    assert.equal((await duyet(p.id)).status, 200);
    const truoc = await ton(vit);
    const t0 = await sequelize.transaction(); // người A đang hoàn tất phiếu (giữ khoá dòng phiếu)
    let resB;
    try {
      await sequelize.query('SELECT Id FROM dbo.PhieuDeNghi WITH (UPDLOCK, HOLDLOCK) WHERE Id = :id', { replacements: { id: p.id }, transaction: t0 });
      const batDau = Date.now();
      const phanHoiB = hoanTat(p.id).then((r) => r);
      await cho(500);
      await sequelize.query("UPDATE dbo.PhieuDeNghi SET trangThai = 'HOAN_THANH' WHERE Id = :id", { replacements: { id: p.id }, transaction: t0 });
      await t0.commit();
      resB = await phanHoiB;
      assert.ok(Date.now() - batDau >= 450, 'B phải chờ A nhả khoá');
    } catch (err) {
      if (!t0.finished) await t0.rollback();
      throw err;
    }
    assert.equal(resB.status, 400);
    assert.equal(resB.body.message, 'Phiếu đã hoàn tất');
    assert.deepEqual(await ton(vit), truoc, 'B không được trừ kho');
  });

  it('US-TK-04 AC5 🔧 · phiếu Đã duyệt → sửa bị từ chối; Chờ duyệt thì sửa được, nhưng không đổi được loại / phiếu liên kết', async () => {
    const p = (await xuatNVL(vit, 6)).body;
    const ok = await sua(p.id, { danhSachHang: [{ hangHoaId: vit, slCan: 7 }], lyDo: 'Tăng số' });
    assert.equal(ok.status, 200, ok.body.message);
    assert.deepEqual([ok.body.danhSachHang[0].slCan, ok.body.lyDo, ok.body.maPhieu], [7, 'Tăng số', p.maPhieu]);
    assert.match((await sua(p.id, { loaiPhieu: 'XUAT_BAN', danhSachHang: [{ hangHoaId: vit, slCan: 7 }] })).body.message, /Không đổi được loại phiếu/);

    assert.equal((await duyet(p.id)).status, 200);
    const res = await sua(p.id, { danhSachHang: [{ hangHoaId: vit, slCan: 99 }] });
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Chỉ sửa được phiếu đang chờ duyệt');
  });

  it('F5.5 · ánh xạ loại phiếu: xuất bán → XUAT_BAN, điều chuyển → XUAT_KHAC (S5), nhập NVL → NHAP_MUA với đơn giá THẬT', async () => {
    const ban = await diHet(await lap({ loaiPhieu: 'XUAT_BAN', toSanXuatId: null, maSoThue: '3700000000', danhSachHang: [{ hangHoaId: vit, slCan: 1 }] }));
    assert.match(ban.maPhieu, /^PDXB-/);
    assert.equal(ban.phieuKho.loaiPhieu, 'XUAT_BAN');
    const khoNhapId = (await api().post('/api/kho').set(auth(tk.ADMIN)).send({ maKho: 'KHO-F55', tenKho: 'Kho Thành Phẩm F5.5' })).body.id;
    const dc = await diHet(await lap({ loaiPhieu: 'XUAT_DIEU_CHUYEN', khoNhapId, danhSachHang: [{ hangHoaId: vit, slCan: 1 }] }));
    assert.match(dc.maPhieu, /^PDDC-/);
    assert.equal(dc.phieuKho.loaiPhieu, 'XUAT_KHAC');

    // Nhập NVL: duyệt thiếu đơn giá → 400 (bản gốc sinh nhập mua giá 0); có giá 14.000 → bình quân tính đúng
    const nhap = (await lap({ loaiPhieu: 'NHAP_NVL', danhSachHang: [{ hangHoaId: vai, slCan: 45 }] })).body;
    assert.match(nhap.maPhieu, /^PDNN-/);
    assert.equal((await duyet(nhap.id)).body.message, 'Dòng 1: phiếu nhập NVL bắt buộc nhập đơn giá lớn hơn 0');
    const truoc = await ton(vai);
    assert.equal((await duyet(nhap.id, [{ thucXuat: 45, donGia: 14000 }])).status, 200);
    const xong = await hoanTat(nhap.id);
    assert.equal(xong.status, 200, xong.body.message);
    assert.equal(xong.body.phieuKho.loaiPhieu, 'NHAP_MUA');
    assert.match(xong.body.phieuKho.maPhieu, /^PN-/);
    const sau = await ton(vai);
    assert.equal(sau.soLuong, truoc.soLuong + 45);
    assert.equal(sau.giaTriTon, truoc.giaTriTon + 45 * 14000);
  });
});

describe('US-TK-05 · Nhận hàng trả lại vào khu cách ly và xuất bù', () => {
  let vai, goc, tl;
  before(async () => {
    vai = await taoHang('VT-TK05-VAI', 'VAT_TU', 'Met');
    await nhapMua(vai, 100, 11000);
    goc = await diHet(await xuatNVL(vai, 50));   // xuất lúc giá 11.000 → còn 50 × 11.000
    await nhapMua(vai, 50, 14000);              // giá đổi → 100 × 12.500
  });

  it('US-TK-05 AC1 · hoàn tất trả lại 8 m → tồn CÁCH LY +8 theo giá lúc xuất gốc 11.000; tồn thường và giá bình quân KHÔNG đổi', async () => {
    assert.deepEqual(await ton(vai), { soLuong: 100, giaTriTon: 1250000, donGiaBinhQuan: 12500, soLuongCachLy: 0, giaTriCachLy: 0 });
    tl = await diHet(await traLai(goc.id, vai, 8));
    assert.equal(tl.phieuKho.loaiPhieu, 'NHAP_TRA_LAI');
    assert.match(tl.phieuKho.maPhieu, /^PN-/);
    assert.deepEqual(await ton(vai), { soLuong: 100, giaTriTon: 1250000, donGiaBinhQuan: 12500, soLuongCachLy: 8, giaTriCachLy: 88000 });
    const [the] = await chon('SELECT * FROM dbo.TheKho WHERE phieuId = :id', { id: tl.phieuKho.id });
    assert.deepEqual([the.loaiGiaoDich, the.loaiTon, the.tonTruoc, the.tonSau, the.donGiaVon], ['NHAP', 'CACH_LY', 0, 8, 11000]);
  });

  it('US-TK-05 AC2 · lập phiếu xuất bù gắn phiếu trả lại → được ngay, KHÔNG chờ QC; hoàn tất trừ ô tồn thường', async () => {
    const bu = await xuatNVL(vai, 5, { phieuTraLaiId: tl.id });
    assert.equal(bu.status, 201, bu.body.message);
    assert.match(bu.body.maPhieu, /^PDNX-/);
    assert.equal(bu.body.phieuTraLai.maPhieu, tl.maPhieu);
    await diHet(bu);
    const t = await ton(vai);
    assert.deepEqual([t.soLuong, t.soLuongCachLy], [95, 8]);
  });

  it('US-TK-05 AC3 · theo dõi phiếu trả lại: đã trả / đã xuất bù / QC / chờ QC / còn bù + phiếu kho sinh ra; theo dõi phiếu gốc', async () => {
    const res = await theoDoi(tl.id, tk.QA_QC);
    assert.equal(res.status, 200, res.body.message);
    const { hangHoaId, maHang, ...so } = res.body.theoHang[0];
    assert.deepEqual([hangHoaId, maHang], [vai, 'VT-TK05-VAI']);
    assert.deepEqual(
      [so.daTra, so.daXuatBu, so.dangXuatBu, so.qcDat, so.qcHuy, so.qcTraNCC, so.choQC, so.conXuatBu],
      [8, 5, 0, 0, 0, 0, 8, 3]);
    assert.equal(res.body.phieuXuatBu.length, 1);
    assert.deepEqual(res.body.phieuKho.map((p) => p.loaiPhieu), ['NHAP_TRA_LAI']);

    const g = (await theoDoi(goc.id)).body;
    assert.deepEqual([g.theoHang[0].daXuat, g.theoHang[0].daTra, g.theoHang[0].dangTra, g.theoHang[0].conTraDuoc], [50, 8, 0, 42]);
    assert.deepEqual(g.phieuTraLai.map((p) => p.maPhieu), [tl.maPhieu]);
    assert.deepEqual(g.phieuKho.map((p) => p.loaiPhieu), ['XUAT_SAN_XUAT']);
  });

  it('US-TK-05 AC4 · đã trả 8, đã bù 5 → bù thêm 4 bị chặn đúng câu', async () => {
    const res = await xuatNVL(vai, 4, { phieuTraLaiId: tl.id });
    assert.equal(res.status, 400);
    assert.equal(res.body.message, '[VT-TK05-VAI] Hàng thử VT-TK05-VAI: xuất bù 4 vượt số còn bù được 3 (đã trả 8, đã/đang bù 5)');
  });

  it('US-TK-05 AC5 · phiếu trả lại chưa hoàn tất → xuất bù bị chặn đúng câu', async () => {
    const tl2 = (await traLai(goc.id, vai, 2)).body;
    const res = await xuatNVL(vai, 1, { phieuTraLaiId: tl2.id });
    assert.equal(res.status, 400);
    assert.equal(res.body.message, `Phiếu ${tl2.maPhieu} chưa hoàn tất nhập hàng trả lại — chưa xuất bù được`);
    assert.equal((await theoDoi(tl2.id)).body.theoHang[0].conXuatBu, 0, 'chưa vào cách ly → chưa có gì để bù');
  });

  it('US-TK-05 AC6 · hai phiếu trả lại cùng gốc đã duyệt song song, tổng vượt số xuất → phiếu hoàn tất SAU bị từ chối', async () => {
    const vit = await taoHang('VT-TK05-AC6');
    await nhapMua(vit, 20, 1000);
    const goc2 = await diHet(await xuatNVL(vit, 10));
    const a = (await traLai(goc2.id, vit, 6)).body;
    assert.equal((await duyet(a.id)).status, 200);
    // Phiếu B lọt qua khi lập cùng lúc với A (giả lập bằng cách ghi thẳng CSDL) — bước hoàn tất là chốt chặn cuối
    const [{ id: b }] = await chon(`
      INSERT dbo.PhieuDeNghi (maPhieu, loaiPhieu, phieuXuatGocId, lyDo, trangThai, nguoiTao, toSanXuatId, khoXuatId)
      OUTPUT INSERTED.Id AS id VALUES ('PDTL-T901', 'TRA_LAI_SX', :goc, N'Lỗi dệt', 'DA_DUYET', 3, :to, :kho)`,
    { goc: goc2.id, to: dm.toMay, kho: dm.kho });
    await chon(`INSERT dbo.PhieuDeNghi_ChiTiet (phieuId, hangHoaId, maHang, tenHang, dvt, slCan)
      OUTPUT INSERTED.Id VALUES (:b, :vit, 'VT-TK05-AC6', N'Hàng thử VT-TK05-AC6', N'Cái', 6)`, { b, vit });

    assert.equal((await hoanTat(a.id)).status, 200, 'A hoàn tất trước → được (chỉ tính phiếu ĐÃ hoàn tất)');
    const resB = await hoanTat(b);
    assert.equal(resB.status, 400);
    assert.equal(resB.body.message, '[VT-TK05-AC6] Hàng thử VT-TK05-AC6: trả 6 vượt số còn trả được 4 (đã xuất 10, đã/đang trả 6)');
    assert.equal((await ton(vit)).soLuongCachLy, 6);
    assert.equal((await api().get(`/api/phieudenghi/${b}`).set(auth(tk.THU_KHO))).body.trangThai, 'DA_DUYET');
  });
});

describe('F5.2 · Danh sách phiếu đề nghị', () => {
  it('lọc loại + trạng thái + từ khoá, luôn phân trang; khoảng ngày ngược → 400; không có → 404', async () => {
    const res = await api().get('/api/phieudenghi?loaiPhieu=TRA_LAI_SX&trangThai=HOAN_THANH&limit=5').set(auth(tk.QUAN_DOC));
    assert.equal(res.status, 200);
    assert.ok(res.body.data.length >= 1);
    assert.ok(res.body.data.every((p) => p.loaiPhieu === 'TRA_LAI_SX' && p.trangThai === 'HOAN_THANH'));
    assert.ok(res.body.data.every((p) => p.phieuXuatGoc?.maPhieu.startsWith('PDNX-')));
    assert.deepEqual([res.body.page, res.body.pages], [1, Math.ceil(res.body.total / 5)]);
    const tim = await api().get('/api/phieudenghi?keyword=PDXB').set(auth(tk.THU_KHO));
    assert.ok(tim.body.data.length >= 1 && tim.body.data.every((p) => p.maPhieu.startsWith('PDXB')));
    assert.equal((await api().get('/api/phieudenghi?fromDate=2026-10-10&toDate=2026-10-01').set(auth(tk.THU_KHO))).status, 400);
    assert.equal((await api().get('/api/phieudenghi/999999').set(auth(tk.THU_KHO))).status, 404);
    assert.equal((await api().get('/api/phieudenghi')).status, 401);
  });
});
