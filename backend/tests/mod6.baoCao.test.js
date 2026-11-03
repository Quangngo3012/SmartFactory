// MOD-6 · Báo cáo kho + trang chủ — US-CH-03 (SRS Bước 3), chức năng F6.1–F6.3 (+ dashboard).
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { api, auth, TK, VAN_PHONG } from './helpers/api.js';
import { tk, dm, dangNhapTatCa, taoHang } from './helpers/sanXuat.js';

after(() => sequelize.close());
before(dangNhapTatCa);

const chon = (sql, replacements) => sequelize.query(sql, { type: QueryTypes.SELECT, replacements });
const xem = (duongDan, token = tk.QA_QC) => api().get(duongDan).set(auth(token));
async function phieuKho(loaiPhieu, hangHoaId, soLuong, ngayThucHien, donGia = 11000) {
  const res = await api().post('/api/phieunhapxuat').set(auth(tk.THU_KHO))
    .send({ loaiPhieu, ngayThucHien, danhSachHang: [{ hangHoaId, soLuong, donGia }] });
  assert.equal(res.status, 201, res.body.message);
}
async function diHet(than) {
  const lap = await api().post('/api/phieudenghi').set(auth(tk.QUAN_DOC)).send({ toSanXuatId: dm.toMay, khoXuatId: dm.kho, ...than });
  assert.equal(lap.status, 201, lap.body.message);
  assert.equal((await api().put(`/api/phieudenghi/${lap.body.id}/duyet`).set(auth(tk.THU_KHO)).send({})).status, 200);
  const xong = await api().put(`/api/phieudenghi/${lap.body.id}/hoantat`).set(auth(tk.THU_KHO));
  assert.equal(xong.status, 200, xong.body.message);
  return xong.body;
}

describe('US-CH-03 · Tra cứu tồn kho, thẻ kho và báo cáo nhập – xuất – tồn', () => {
  let vai, cachLy;
  before(async () => {
    // Vải: 4 giao dịch, ghi sổ KHÔNG theo thứ tự ngày (phiếu 20/09 nhập sau cùng — ghi lùi ngày, MOD-5 cho phép)
    vai = await taoHang('VT-CH03-VAI', 'VAT_TU', 'Met');
    await phieuKho('NHAP_MUA', vai, 100, '2026-08-20');
    await phieuKho('XUAT_KHAC', vai, 30, '2026-09-05');
    await phieuKho('XUAT_KHAC', vai, 20, '2026-10-03');
    await phieuKho('NHAP_MUA', vai, 50, '2026-09-20', 14000);
    // Mã có hàng cách ly: nhập 100 → xuất 50 cho sản xuất → tổ trả lại 8 m vào cách ly
    cachLy = await taoHang('VT-CH03-CACHLY', 'VAT_TU', 'Met');
    await phieuKho('NHAP_MUA', cachLy, 100, undefined);
    const goc = await diHet({ loaiPhieu: 'XUAT_NVL', danhSachHang: [{ hangHoaId: cachLy, slCan: 50 }] });
    await diHet({ loaiPhieu: 'TRA_LAI_SX', phieuXuatGocId: goc.id, lyDo: 'Vải loang màu', danhSachHang: [{ hangHoaId: cachLy, slCan: 8 }] });
  });

  it('US-CH-03 AC1 · thẻ kho 4 giao dịch: đủ dòng, mới ghi sổ trước, đủ thông tin, tồn sau dòng trước = tồn trước dòng sau', async () => {
    const res = await xem('/api/tonkho/lichsu?maHangHoa=VT-CH03-VAI');
    assert.equal(res.status, 200, res.body.message);
    assert.equal(res.body.hangHoa.maHangHoa, 'VT-CH03-VAI');
    assert.deepEqual([res.body.total, res.body.tonHienTai, res.body.tonCachLy], [4, 100, 0]);
    const tx = res.body.transactions;
    assert.deepEqual(tx.map((t) => [t.loaiGiaoDich, t.tonTruoc, t.soLuongGiaoDich, t.tonSau]),
      [['NHAP', 50, 50, 100], ['XUAT', 70, 20, 50], ['XUAT', 100, 30, 70], ['NHAP', 0, 100, 100]]);
    for (let i = 0; i < tx.length - 1; i += 1) assert.equal(tx[i].tonTruoc, tx[i + 1].tonSau, `dòng ${i}`); // mới trước → so với dòng ngay sau
    assert.match(tx[0].phieu.maPhieu, /^PN-/);
    assert.equal(tx[0].nguoiThucHien.hoTen, 'Thủ kho Dĩ An');
    assert.equal(new Date(tx[0].ngayGiaoDich).toLocaleDateString('en-CA'), '2026-09-20', 'ngày chứng từ giữ nguyên, chỉ thứ tự là theo ghi sổ');
    assert.equal(tx[0].loaiTon, 'THUONG');
  });

  it('F6.2 · thẻ kho lọc theo ngày chứng từ, phân trang, theo ô tồn; mã không có → 404', async () => {
    const thang9 = (await xem('/api/tonkho/lichsu?maHangHoa=VT-CH03-VAI&fromDate=2026-09-01&toDate=2026-09-30')).body;
    assert.deepEqual(thang9.transactions.map((t) => t.soLuongGiaoDich), [50, 30]);
    const trang = (await xem('/api/tonkho/lichsu?maHangHoa=VT-CH03-VAI&page=2&limit=3')).body;
    assert.deepEqual([trang.page, trang.pages, trang.transactions.length], [2, 2, 1]);
    const cl = (await xem('/api/tonkho/lichsu?maHangHoa=VT-CH03-CACHLY&loaiTon=CACH_LY')).body;
    assert.deepEqual(cl.transactions.map((t) => [t.loaiTon, t.tonTruoc, t.tonSau]), [['CACH_LY', 0, 8]]);
    assert.equal(cl.tonCachLy, 8);
    const khongCo = await xem('/api/tonkho/lichsu?maHangHoa=KHONG-CO-MA');
    assert.equal(khongCo.status, 404);
    assert.equal(khongCo.body.message, 'Không tìm thấy mã hàng hoá');
    assert.equal((await xem('/api/tonkho/lichsu')).status, 400);
  });

  it('US-CH-03 AC2 · kỳ 01/09 – 30/09: đầu 100 + nhập 50 − xuất 30 = cuối 120; hàng cách ly KHÔNG tính vào tồn', async () => {
    const thang9 = await xem('/api/tonkho/baocao?fromDate=2026-09-01&toDate=2026-09-30');
    assert.equal(thang9.status, 200, thang9.body.message);
    const v = thang9.body.find((d) => d.maHangHoa === 'VT-CH03-VAI');
    assert.deepEqual([v.donViTinh, v.loaiHangHoa, v.tonDauKy, v.nhapTrongKy, v.xuatTrongKy, v.tonCuoiKy], ['Met', 'VAT_TU', 100, 50, 30, 120]);
    for (const d of thang9.body) assert.equal(d.tonCuoiKy, d.tonDauKy + d.nhapTrongKy - d.xuatTrongKy, d.maHangHoa);

    const tatCa = (await xem('/api/tonkho/baocao')).body; // mặc định: từ đầu tới hôm nay
    const c = tatCa.find((d) => d.maHangHoa === 'VT-CH03-CACHLY');
    assert.deepEqual([c.tonDauKy, c.nhapTrongKy, c.xuatTrongKy, c.tonCuoiKy], [0, 100, 50, 50], '8 m trong cách ly không cộng vào tồn cuối');
  });

  it('F6.3 · bỏ mã không có số liệu gì trong kỳ', async () => {
    await taoHang('VT-CH03-TRONG');
    const res = (await xem('/api/tonkho/baocao?fromDate=2026-09-01&toDate=2026-09-30')).body;
    assert.equal(res.find((d) => d.maHangHoa === 'VT-CH03-TRONG'), undefined);
    assert.equal(res.find((d) => d.maHangHoa === 'VT-CH03-CACHLY'), undefined, 'mọi giao dịch của mã này đều sau kỳ');
  });

  it('US-CH-03 AC3 · tồn kho hiện tại tách tồn thường (xuất được) và tồn cách ly (không xuất được)', async () => {
    const res = await xem('/api/tonkho?keyword=VT-CH03-CACHLY');
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 1);
    const d = res.body[0];
    assert.deepEqual([d.hangHoa.maHangHoa, d.soLuong, d.giaTriTon, d.soLuongCachLy, d.giaTriCachLy], ['VT-CH03-CACHLY', 50, 550000, 8, 88000]);
  });

  it('F6.1 · mã chưa từng nhập vẫn hiện (tồn 0); đánh dấu dưới tồn tối thiểu; lọc loại; phân trang', async () => {
    const res = await api().post('/api/hanghoa').set(auth(tk.ADMIN))
      .send({ maHangHoa: 'VT-CH03-TOITHIEU', tenHangHoa: 'Hàng có tồn tối thiểu', loaiHangHoa: 'VAT_TU', donViTinh: 'Cái', tonToiThieu: 5 });
    assert.equal(res.status, 201, res.body.message);
    const moi = (await xem('/api/tonkho?keyword=VT-CH03-TOITHIEU')).body[0];
    assert.deepEqual([moi.soLuong, moi.soLuongCachLy, moi.duoiToiThieu], [0, 0, true]);
    assert.equal((await xem('/api/tonkho?keyword=VT-CH03-VAI')).body[0].duoiToiThieu, false, 'tồn tối thiểu 0 = không cảnh báo');
    const duoi = (await xem('/api/tonkho?duoiToiThieu=1')).body;
    assert.ok(duoi.some((x) => x.hangHoa.maHangHoa === 'VT-CH03-TOITHIEU') && duoi.every((x) => x.duoiToiThieu));
    const tp = (await xem('/api/tonkho?loaiHangHoa=THANH_PHAM')).body;
    assert.ok(tp.length > 0 && tp.every((x) => x.hangHoa.loaiHangHoa === 'THANH_PHAM'));
    const trang = (await xem('/api/tonkho?page=1&limit=5')).body;
    assert.deepEqual([trang.data.length, trang.page, trang.pages], [5, 1, Math.ceil(trang.total / 5)]);
  });

  it('US-CH-03 AC4 🔧 · từ ngày sau đến ngày / ngày sai định dạng → "Khoảng thời gian không hợp lệ"', async () => {
    for (const q of ['fromDate=2026-09-30&toDate=2026-09-01', 'fromDate=2026-13-01', 'toDate=2026-02-30', 'fromDate=abc']) {
      const res = await xem(`/api/tonkho/baocao?${q}`);
      assert.equal(res.status, 400, q);
      assert.equal(res.body.message, 'Khoảng thời gian không hợp lệ');
    }
    assert.equal((await xem('/api/tonkho/lichsu?maHangHoa=VT-CH03-VAI&fromDate=2026-09-30&toDate=2026-09-01')).status, 400);
  });
});

describe('K4 · Báo cáo khớp tồn kho trên TOÀN CSDL', () => {
  it('báo cáo từ đầu tới hôm nay: tồn cuối kỳ = TonKho.soLuong của mọi mặt hàng; không mã nào có tồn mà thiếu trong báo cáo', async () => {
    const baoCao = new Map((await xem('/api/tonkho/baocao')).body.map((d) => [d.hangHoaId, d.tonCuoiKy]));
    const ton = await chon('SELECT hangHoaId, soLuong FROM dbo.TonKho');
    assert.ok(ton.length > 10, 'cần dữ liệu của các bộ kiểm thử trước');
    for (const t of ton) {
      if (t.soLuong === 0 && !baoCao.has(t.hangHoaId)) continue;
      assert.equal(baoCao.get(t.hangHoaId), t.soLuong, `hàng hoá ID ${t.hangHoaId}`);
    }
  });
});

describe('Dashboard + phân quyền', () => {
  it('trang chủ: top 10 tồn, đếm dưới tồn tối thiểu (kể cả mã chưa từng nhập), kế hoạch / lệnh theo trạng thái, chất lượng', async () => {
    const truoc = (await xem('/api/dashboard', tk.THU_KHO)).body;
    await api().post('/api/hanghoa').set(auth(tk.ADMIN))
      .send({ maHangHoa: 'VT-DASH-TT', tenHangHoa: 'Chưa nhập, có tối thiểu', loaiHangHoa: 'VAT_TU', donViTinh: 'Cái', tonToiThieu: 3 });
    const sau = (await xem('/api/dashboard', tk.THU_KHO)).body;
    assert.equal(sau.soMucCanhBao, truoc.soMucCanhBao + 1);
    assert.equal(sau.tonKhoThap.length, 10);
    for (let i = 1; i < 10; i += 1) assert.ok(sau.tonKhoThap[i - 1].soLuong >= sau.tonKhoThap[i].soLuong);
    assert.deepEqual(Object.keys(sau.khsxCount), ['DANG_LAP', 'CHO_DUYET', 'DA_DUYET', 'HOAN_THANH', 'DA_HUY']);
    assert.deepEqual(Object.keys(sau.lenhCount), ['CHUA_THUC_HIEN', 'DANG_THUC_HIEN', 'CHO_QC', 'HOAN_THANH', 'DA_HUY']);
    const [{ n }] = await chon('SELECT COUNT(*) AS n FROM dbo.KeHoachSanXuat');
    assert.equal(Object.values(sau.khsxCount).reduce((a, b) => a + b, 0), n);
    assert.ok(sau.qaqcStats.tongKiemTra > 0 && sau.qaqcStats.tongDat <= sau.qaqcStats.tongKiemTra);
    assert.ok(sau.giaTriTon.thuong > 0);
  });

  it('4 vai trò văn phòng xem được báo cáo và trang chủ; tổ trưởng → 403 (Q3); chưa đăng nhập → 401', async () => {
    for (const duong of ['/api/tonkho', '/api/tonkho/baocao', '/api/dashboard']) assert.equal((await xem(duong, tk.TO_TRUONG)).status, 403, duong);
    for (const vaiTro of VAN_PHONG) {
      for (const duong of ['/api/tonkho', '/api/tonkho/baocao', '/api/tonkho/lichsu?maHangHoa=VT-CH03-VAI', '/api/dashboard']) {
        assert.equal((await xem(duong, tk[vaiTro])).status, 200, `${vaiTro} ${duong}`);
      }
    }
    for (const duong of ['/api/tonkho', '/api/tonkho/baocao', '/api/dashboard']) assert.equal((await api().get(duong)).status, 401, duong);
  });
});
