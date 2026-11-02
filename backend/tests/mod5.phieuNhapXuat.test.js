// MOD-5 · Phiếu nhập / xuất kho + điểm ghi kho duy nhất — US-TK-01, TK-02 (SRS Bước 3), chức năng F5.0, F5.1.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { PhieuNhapXuat } from '../models/NhapXuatTon.js';
import { ghiBienDongKho } from '../services/khoService.js';
import { api, auth, dangNhap, TK } from './helpers/api.js';

after(() => sequelize.close());

const chon = (sql, replacements) => sequelize.query(sql, { type: QueryTypes.SELECT, replacements });
const tk = {};
const ton = async (hangHoaId) => (await chon(
  'SELECT soLuong, giaTriTon, donGiaBinhQuan FROM dbo.TonKho WHERE hangHoaId = :id', { id: hangHoaId }))[0];
const theKhoCuoi = async (hangHoaId) => (await chon(
  'SELECT TOP 1 * FROM dbo.TheKho WHERE hangHoaId = :id ORDER BY Id DESC', { id: hangHoaId }))[0];
const dem = async (bang) => (await chon(`SELECT COUNT(*) AS n FROM dbo.${bang}`))[0].n;

async function taoHang(ma, them = {}) {
  const res = await api().post('/api/hanghoa').set(auth(tk.ADMIN))
    .send({ maHangHoa: ma, tenHangHoa: `Hàng thử ${ma}`, loaiHangHoa: 'VAT_TU', donViTinh: 'Cái', ...them });
  assert.equal(res.status, 201, res.body.message);
  return res.body.id;
}
const lapPhieu = (loaiPhieu, danhSachHang, them = {}, token = tk.THU_KHO) =>
  api().post('/api/phieunhapxuat').set(auth(token)).send({ loaiPhieu, danhSachHang, ...them });

before(async () => {
  for (const [vaiTro, email] of Object.entries(TK)) tk[vaiTro] = await dangNhap(email);
});

describe('US-TK-01 · Nhập mua có đơn giá — giá vốn bình quân', () => {
  let vt;
  it('US-TK-01 AC1 · tồn 100 × 10.000, nhập 50 × 13.000 → 150 / 1.650.000 / BQ 11.000; thẻ kho 100 → 150', async () => {
    vt = await taoHang('VT-TK01');
    assert.equal((await lapPhieu('NHAP_MUA', [{ hangHoaId: vt, soLuong: 100, donGia: 10000 }])).status, 201);
    const res = await lapPhieu('NHAP_MUA', [{ hangHoaId: vt, soLuong: 50, donGia: 13000 }], { doiTac: 'Nhà cung cấp hoá chất (mẫu)' });
    assert.equal(res.status, 201);
    assert.match(res.body.maPhieu, /^PN-\d{4}$/);
    assert.equal(res.body.nguoiThucHien.hoTen, 'Thủ kho Dĩ An');
    assert.equal(res.body.danhSachHang[0].hangHoa.maHangHoa, 'VT-TK01');

    assert.deepEqual(await ton(vt), { soLuong: 150, giaTriTon: 1650000, donGiaBinhQuan: 11000 });
    const the = await theKhoCuoi(vt);
    assert.deepEqual([the.loaiGiaoDich, the.tonTruoc, the.tonSau, the.donGiaVon, the.thanhTienVon], ['NHAP', 100, 150, 13000, 650000]);
    assert.equal(the.phieuThamChieu, res.body.maPhieu);
  });

  it('US-TK-01 AC2 · phiếu 3 dòng ghi trong MỘT giao dịch: tồn, thẻ kho, phiếu khớp nhau', async () => {
    const ids = [await taoHang('VT-3D1'), await taoHang('VT-3D2'), await taoHang('VT-3D3')];
    const truoc = await dem('TheKho');
    const res = await lapPhieu('NHAP_MUA', ids.map((id, i) => ({ hangHoaId: id, soLuong: 10 * (i + 1), donGia: 1000 })));
    assert.equal(res.status, 201);
    assert.equal(res.body.danhSachHang.length, 3);
    assert.equal(await dem('TheKho'), truoc + 3);
    const [{ n }] = await chon('SELECT COUNT(*) AS n FROM dbo.TheKho WHERE phieuId = :p', { p: res.body.id });
    assert.equal(n, 3);
    for (const [i, id] of ids.entries()) assert.equal((await ton(id)).soLuong, 10 * (i + 1));
  });

  it('US-TK-01 AC3 · một dòng đơn giá 0 → 400, KHÔNG dòng nào được ghi, không sinh phiếu', async () => {
    const [phieuTruoc, theTruoc] = [await dem('PhieuNhapXuat'), await dem('TheKho')];
    const res = await lapPhieu('NHAP_MUA', [{ hangHoaId: vt, soLuong: 5, donGia: 12000 }, { hangHoaId: vt, soLuong: 5, donGia: 0 }]);
    assert.equal(res.status, 400);
    assert.match(res.body.message, /Phiếu nhập mua bắt buộc nhập đơn giá lớn hơn 0/);
    assert.deepEqual([await dem('PhieuNhapXuat'), await dem('TheKho')], [phieuTruoc, theTruoc]);
  });

  it('US-TK-01 AC4 · số lượng ≤ 0 / danh sách trống → 400 đúng câu', async () => {
    const am = await lapPhieu('NHAP_MUA', [{ hangHoaId: vt, soLuong: 0, donGia: 1000 }]);
    assert.match(am.body.message, /Số lượng phải lớn hơn 0/);
    const trong = await lapPhieu('NHAP_MUA', []);
    assert.match(trong.body.message, /Danh sách hàng hóa không được để trống/);
  });

  it('quy đổi đơn vị mua: 2 cuộn × 1.500.000 đ, đo 98 m → máy chủ tự tính 30.612,2449 đ/m (bỏ qua giá trình duyệt gửi)', async () => {
    const vai = await taoHang('VT-VAI', { donViTinh: 'Met', kieuQuyDoi: 'BIEN_THIEN', donViMua: 'Cuộn' });
    const res = await lapPhieu('NHAP_MUA', [{ hangHoaId: vai, soLuong: 98, donGia: 1, soLuongMua: 2, donGiaMua: 1500000, quyCachLo: 'Lô 07' }]);
    assert.equal(res.status, 201, res.body.message);
    const dong = res.body.danhSachHang[0];
    assert.deepEqual([dong.donGia, dong.soLuongMua, dong.donViMua, dong.donGiaMua], [30612.2449, 2, 'Cuộn', 1500000]);
    assert.deepEqual(await ton(vai), { soLuong: 98, giaTriTon: 3000000, donGiaBinhQuan: 30612.2449 });
    assert.match((await theKhoCuoi(vai)).dienGiai, /Nhập 2 Cuộn → 98 Met \(Lô 07\)/);

    const thieu = await lapPhieu('NHAP_MUA', [{ hangHoaId: vai, soLuong: 50, donGia: 30000 }]);
    assert.equal(thieu.status, 400);
    assert.match(thieu.body.message, /phải ghi số Cuộn mua và lượng thực đo/);
  });

  it('S5 · nhập khác không đơn giá → CỘNG kho, theo giá bình quân hiện hành, mã PN', async () => {
    const res = await lapPhieu('NHAP_KHAC', [{ hangHoaId: vt, soLuong: 10 }], { ghiChu: 'Kiểm kê thừa' });
    assert.equal(res.status, 201);
    assert.match(res.body.maPhieu, /^PN-/);
    assert.equal(res.body.danhSachHang[0].donGia, 11000);
    assert.deepEqual(await ton(vt), { soLuong: 160, giaTriTon: 1760000, donGiaBinhQuan: 11000 });
  });
});

describe('US-TK-02 · Xuất kho trực tiếp', () => {
  let vt;
  before(async () => {
    vt = await taoHang('VT-TK02');
    await lapPhieu('NHAP_MUA', [{ hangHoaId: vt, soLuong: 100, donGia: 10000 }]);
    await lapPhieu('NHAP_MUA', [{ hangHoaId: vt, soLuong: 50, donGia: 13000 }]);
  });

  it('US-TK-02 AC1 · xuất 30 → 120 / 1.320.000, bình quân giữ 11.000; thẻ kho XUAT 330.000; dòng phiếu ghi giá vốn thực', async () => {
    const [{ toMay }] = await chon("SELECT Id AS toMay FROM dbo.ToSanXuat WHERE maTo = 'TO-MAY'");
    const res = await lapPhieu('XUAT_SAN_XUAT', [{ hangHoaId: vt, soLuong: 30 }], { toSanXuatId: toMay });
    assert.equal(res.status, 201);
    assert.match(res.body.maPhieu, /^PX-\d{4}$/);
    assert.deepEqual([res.body.toSanXuatId, res.body.toSanXuat.tenTo], [toMay, 'Tổ May bọc']);
    assert.equal(res.body.danhSachHang[0].donGia, 11000);
    assert.deepEqual(await ton(vt), { soLuong: 120, giaTriTon: 1320000, donGiaBinhQuan: 11000 });
    const the = await theKhoCuoi(vt);
    assert.deepEqual([the.loaiGiaoDich, the.tonTruoc, the.tonSau, the.thanhTienVon], ['XUAT', 150, 120, 330000]);
  });

  it('US-TK-02 AC2 · xuất hết 120 → tồn 0 và giá trị 0 đ tròn', async () => {
    assert.equal((await lapPhieu('XUAT_BAN', [{ hangHoaId: vt, soLuong: 120 }])).status, 201);
    const sau = await ton(vt);
    assert.deepEqual([sau.soLuong, sau.giaTriTon], [0, 0]);
  });

  it('US-TK-02 AC3 · phiếu 3 dòng, dòng 2 thiếu tồn → 400 nêu rõ, HUỶ TOÀN BỘ (dòng 1 không bị trừ)', async () => {
    const [a, b, c] = [await taoHang('VT-X1'), await taoHang('VT-X2'), await taoHang('VT-X3')];
    await lapPhieu('NHAP_MUA', [{ hangHoaId: a, soLuong: 20, donGia: 1000 }, { hangHoaId: b, soLuong: 5, donGia: 1000 }, { hangHoaId: c, soLuong: 20, donGia: 1000 }]);
    const phieuTruoc = await dem('PhieuNhapXuat');
    const res = await lapPhieu('XUAT_SAN_XUAT', [{ hangHoaId: a, soLuong: 10 }, { hangHoaId: b, soLuong: 8 }, { hangHoaId: c, soLuong: 1 }]);
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Hàng hoá [VT-X2] Hàng thử VT-X2 không đủ tồn kho (Hiện có: 5, Cần: 8)');
    assert.deepEqual([(await ton(a)).soLuong, (await ton(b)).soLuong, (await ton(c)).soLuong], [20, 5, 20]);
    assert.equal(await dem('PhieuNhapXuat'), phieuTruoc); // mã đã cấp bị bỏ, phiếu không được lưu
  });

  it('US-TK-02 AC4 · loại phiếu chỉ hệ thống sinh / loại cũ KHAC → 400 "Loại phiếu không hợp lệ"', async () => {
    for (const loai of ['NHAP_TRA_LAI', 'GIAI_PHONG_CACH_LY', 'XUAT_HUY', 'XUAT_TRA_NCC', 'KHAC']) {
      const res = await lapPhieu(loai, [{ hangHoaId: vt, soLuong: 1, donGia: 1000 }]);
      assert.equal(res.status, 400, loai);
      assert.match(res.body.message, /Loại phiếu không hợp lệ/);
    }
  });

  it('S5 · xuất khác → TRỪ kho, mã PX', async () => {
    const id = await taoHang('VT-XK');
    await lapPhieu('NHAP_MUA', [{ hangHoaId: id, soLuong: 10, donGia: 500 }]);
    const res = await lapPhieu('XUAT_KHAC', [{ hangHoaId: id, soLuong: 4 }], { ghiChu: 'Hao hụt kiểm kê' });
    assert.match(res.body.maPhieu, /^PX-/);
    assert.equal((await ton(id)).soLuong, 6);
  });
});

// Tất định, không phụ thuộc may rủi: người A mở giao dịch và ĐANG GIỮ dòng tồn (đã đọc, chưa ghi); đúng lúc đó người B
// gửi phiếu qua API; sau 0,5 giây A mới ghi rồi chốt. Có khoá → B phải chờ A xong mới đọc tồn. Không khoá → B đọc số cũ
// và ghi đè (đã thử: bỏ UPDLOCK / HOLDLOCK trong khoService.js thì cả hai ca dưới đều hỏng).
async function nguoiAGiuDongTon(hangHoaId, viecCuaA, yeuCauCuaB) {
  const t0 = await sequelize.transaction();
  try {
    await sequelize.query('SELECT soLuong FROM dbo.TonKho WITH (UPDLOCK, HOLDLOCK) WHERE hangHoaId = :id',
      { replacements: { id: hangHoaId }, transaction: t0 });
    const phanHoiB = yeuCauCuaB().then((r) => r); // .then() mới thật sự gửi yêu cầu supertest
    await new Promise((r) => setTimeout(r, 500));
    const phieuA = await PhieuNhapXuat.create({ maPhieu: `PX-T-${hangHoaId}`, loaiPhieu: 'XUAT_KHAC', nguoiThucHienId: 2 }, { transaction: t0 });
    await ghiBienDongKho({ hangHoaId, phieuId: phieuA.id, nguoiThucHienId: 2, ...viecCuaA }, t0);
    await t0.commit();
    return await phanHoiB;
  } catch (err) {
    if (!t0.finished) await t0.rollback();
    throw err;
  }
}

describe('SRS D7 · Hai người thao tác cùng lúc trên một mặt hàng', () => {
  it('A đang xuất 80 từ tồn 100 thì B gửi phiếu xuất 80 → B phải chờ, rồi bị từ chối vì chỉ còn 20 (không trừ trùng)', async () => {
    const id = await taoHang('VT-DONGTHOI');
    await lapPhieu('NHAP_MUA', [{ hangHoaId: id, soLuong: 100, donGia: 1000 }]);
    const resB = await nguoiAGiuDongTon(id, { soLuong: 80, laNhap: false },
      () => lapPhieu('XUAT_SAN_XUAT', [{ hangHoaId: id, soLuong: 80 }], {}, tk.ADMIN));
    assert.equal(resB.status, 400);
    assert.match(resB.body.message, /không đủ tồn kho \(Hiện có: 20, Cần: 80\)/);
    assert.equal((await ton(id)).soLuong, 20);
  });

  it('A đang nhập LẦN ĐẦU (chưa có dòng tồn) thì B cũng nhập → B chờ, rồi cộng tiếp vào đúng một dòng tồn', async () => {
    const id = await taoHang('VT-NHAPDAU');
    const resB = await nguoiAGiuDongTon(id, { soLuong: 30, laNhap: true, donGiaNhap: 1000 },
      () => lapPhieu('NHAP_MUA', [{ hangHoaId: id, soLuong: 70, donGia: 2000 }], {}, tk.ADMIN));
    assert.equal(resB.status, 201, resB.body.message);
    const [{ n }] = await chon('SELECT COUNT(*) AS n FROM dbo.TonKho WHERE hangHoaId = :id', { id });
    assert.equal(n, 1);
    assert.deepEqual(await ton(id), { soLuong: 100, giaTriTon: 170000, donGiaBinhQuan: 1700 });
  });
});

describe('Ngày chứng từ', () => {
  it('ghi lùi ngày được (phiếu giấy nhập sau) — thẻ kho mang đúng ngày đó; ngày tương lai → 400', async () => {
    const id = await taoHang('VT-NGAY');
    const res = await lapPhieu('NHAP_MUA', [{ hangHoaId: id, soLuong: 1, donGia: 1000 }], { ngayThucHien: '2026-10-01' });
    assert.equal(res.status, 201);
    assert.equal(new Date(res.body.ngayThucHien).toLocaleDateString('en-CA'), '2026-10-01');
    assert.equal(new Date((await theKhoCuoi(id)).ngayGiaoDich).toLocaleDateString('en-CA'), '2026-10-01');

    const mai = new Date(Date.now() + 86400000).toLocaleDateString('en-CA');
    const tuongLai = await lapPhieu('NHAP_MUA', [{ hangHoaId: id, soLuong: 1, donGia: 1000 }], { ngayThucHien: mai });
    assert.equal(tuongLai.status, 400);
    assert.equal(tuongLai.body.message, 'Ngày phiếu không được ở tương lai');
  });
});

describe('F5.1 · Danh sách và chi tiết phiếu', () => {
  it('lọc Nhập / Xuất (Xuất gồm cả XUAT_KHAC), tìm theo mã, phân trang; khoảng ngày ngược → 400; id không có → 404', async () => {
    const xuat = await api().get('/api/phieunhapxuat').query({ loaiPhieu: 'XUAT' }).set(auth(tk.QUAN_DOC));
    assert.equal(xuat.status, 200);
    assert.ok(xuat.body.some((p) => p.loaiPhieu === 'XUAT_KHAC'));
    assert.ok(xuat.body.every((p) => p.loaiPhieu.startsWith('XUAT_')));
    const nhap = await api().get('/api/phieunhapxuat').query({ loaiPhieu: 'NHAP' }).set(auth(tk.THU_KHO));
    assert.ok(nhap.body.every((p) => p.loaiPhieu.startsWith('NHAP_')));

    const ma = xuat.body[0].maPhieu;
    const tim = await api().get('/api/phieunhapxuat').query({ keyword: ma }).set(auth(tk.THU_KHO));
    assert.deepEqual(tim.body.map((p) => p.maPhieu), [ma]);

    const trang = await api().get('/api/phieunhapxuat').query({ page: 1, limit: 3 }).set(auth(tk.THU_KHO));
    assert.equal(trang.body.data.length, 3);
    assert.ok(trang.body.total >= 10);
    assert.ok(trang.body.data.every((p) => Array.isArray(p.danhSachHang) && p.nguoiThucHien?.hoTen));

    const nguoc = await api().get('/api/phieunhapxuat').query({ fromDate: '2026-10-20', toDate: '2026-10-01' }).set(auth(tk.THU_KHO));
    assert.equal(nguoc.status, 400);
    assert.equal(nguoc.body.message, 'Khoảng thời gian không hợp lệ');

    const ct = await api().get(`/api/phieunhapxuat/${xuat.body[0].id}`).set(auth(tk.QUAN_DOC));
    assert.equal(ct.body.maPhieu, ma);
    assert.equal((await api().get('/api/phieunhapxuat/999999').set(auth(tk.THU_KHO))).status, 404);
  });
});

describe('K4 · Toàn vẹn kho', () => {
  it('mọi mặt hàng: tồn kho = tồn sau ở dòng thẻ kho cuối cùng; không mã nào tồn âm', async () => {
    const lech = await chon(`
      SELECT hh.maHangHoa, tk.soLuong, cuoi.tonSau
      FROM dbo.TonKho tk
      JOIN dbo.HangHoa hh ON hh.Id = tk.hangHoaId
      CROSS APPLY (SELECT TOP 1 tonSau FROM dbo.TheKho WHERE hangHoaId = tk.hangHoaId AND loaiTon = 'THUONG' ORDER BY Id DESC) cuoi
      WHERE cuoi.tonSau <> tk.soLuong`);
    assert.deepEqual(lech, []);
    const [{ am }] = await chon('SELECT COUNT(*) AS am FROM dbo.TonKho WHERE soLuong < 0 OR soLuongCachLy < 0');
    assert.equal(am, 0);
  });
});

describe('Phân quyền MOD-5 phiếu nhập / xuất (K7)', () => {
  it('Quản đốc xem được nhưng không lập; QA/QC không xem, không lập; chưa đăng nhập → 401', async () => {
    assert.equal((await api().get('/api/phieunhapxuat').set(auth(tk.QUAN_DOC))).status, 200);
    assert.equal((await lapPhieu('XUAT_BAN', [{ hangHoaId: 1, soLuong: 1 }], {}, tk.QUAN_DOC)).status, 403);
    assert.equal((await api().get('/api/phieunhapxuat').set(auth(tk.QA_QC))).status, 403);
    assert.equal((await api().get('/api/phieunhapxuat/1').set(auth(tk.QA_QC))).status, 403);
    assert.equal((await lapPhieu('NHAP_MUA', [{ hangHoaId: 1, soLuong: 1, donGia: 1 }], {}, tk.QA_QC)).status, 403);
    assert.equal((await api().get('/api/phieunhapxuat')).status, 401);
  });
});
