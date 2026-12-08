// MOD-4 · QC xử lý hàng NVL trả lại trong khu cách ly — US-QC-04 (SRS Bước 3), chức năng F4.6.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { KiemTraChatLuong, QCChiTiet } from '../models/SanXuatQC.js';
import { khoaPhieu } from '../services/hanMucTraLai.js';
import { api, auth } from './helpers/api.js';
import { tk, dm, dangNhapTatCa, taoHang } from './helpers/sanXuat.js';

after(() => sequelize.close());

const chon = (sql, replacements) => sequelize.query(sql, { type: QueryTypes.SELECT, replacements });
const ton = async (id) => (await chon(`SELECT soLuong, giaTriTon, donGiaBinhQuan, soLuongCachLy, giaTriCachLy
  FROM dbo.TonKho WHERE hangHoaId = :id`, { id }))[0];
let ncc;

async function nhapMua(hangHoaId, soLuong, donGia) {
  const res = await api().post('/api/phieunhapxuat').set(auth(tk.THU_KHO))
    .send({ loaiPhieu: 'NHAP_MUA', danhSachHang: [{ hangHoaId, soLuong, donGia }] });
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
// Hàng đã nằm trong cách ly: nhập 100 × 11.000 → xuất 50 (giá 11.000) → nhập 50 × 14.000 (bình quân 12.500) → trả lại `slTra` vào cách ly
async function hangTrongCachLy(ma, slTra = 8) {
  const vt = await taoHang(ma, 'VAT_TU', 'Met');
  await nhapMua(vt, 100, 11000);
  const goc = await diHet({ loaiPhieu: 'XUAT_NVL', danhSachHang: [{ hangHoaId: vt, slCan: 50 }] });
  await nhapMua(vt, 50, 14000);
  const tl = await diHet({ loaiPhieu: 'TRA_LAI_SX', phieuXuatGocId: goc.id, lyDo: 'Vải loang màu', danhSachHang: [{ hangHoaId: vt, slCan: slTra }] });
  return { vt, tl, ma };
}
const lapQC = (than, token = tk.QA_QC) => api().post('/api/qaqc').set(auth(token)).send(than);
const suaQC = (id, than) => api().put(`/api/qaqc/${id}`).set(auth(tk.QA_QC)).send(than);
const xuLy = (tl, hangHoaId, { kiem, dat = 0, sua = 0, huy = 0, traNCC = 0 }, them = {}) => ({
  loaiKiemDinh: 'HANG_TRA_LAI', hinhThucKiem: 'TOAN_BO', phieuDeNghiId: tl.id, ketQua: 'DUYET_MOT_PHAN', ...them,
  danhSachKiemTra: [{ hangHoaId, soLuongKiemTra: kiem, soLuongDat: dat, soLuongSuaLai: sua, soLuongHuy: huy, soLuongTraNCC: traNCC }],
});
const theoDoi = async (tl) => (await api().get(`/api/phieudenghi/${tl.id}/theo-doi`).set(auth(tk.THU_KHO))).body;

before(async () => {
  await dangNhapTatCa();
  [ncc] = await chon("SELECT Id AS id, tenDoiTac FROM dbo.DoiTac WHERE maDoiTac = 'NCC-DEMO'");
});

describe('US-QC-04 · Xử lý NVL lỗi trả lại', () => {
  let h, phieu;
  before(async () => { h = await hangTrongCachLy('VT-QC04-VAI'); });

  it('US-QC-04 AC1 · 8 m cách ly → đạt 3, trả NCC 4, huỷ 1: MỘT transaction sinh 3 phiếu kho, cách ly về 0, phiếu bị khoá', async () => {
    assert.deepEqual(await ton(h.vt), { soLuong: 100, giaTriTon: 1250000, donGiaBinhQuan: 12500, soLuongCachLy: 8, giaTriCachLy: 88000 });
    const res = await lapQC(xuLy(h.tl, h.vt, { kiem: 8, dat: 3, traNCC: 4, huy: 1 }, { nhaCungCapId: ncc.id }));
    assert.equal(res.status, 201, res.body.message);
    phieu = res.body;
    assert.equal(phieu.daGhiKho, true);
    assert.equal(phieu.nhaCungCap.tenDoiTac, ncc.tenDoiTac);
    assert.equal(phieu.danhSachKiemTra[0].soLuongLoi, 5, 'số lỗi = sửa + huỷ + trả NCC, máy chủ tự tính');
    const sinhRa = Object.fromEntries(phieu.phieuKhoSinhRa.map((p) => [p.loaiPhieu, p.maPhieu]));
    assert.deepEqual(Object.keys(sinhRa).sort(), ['GIAI_PHONG_CACH_LY', 'XUAT_HUY', 'XUAT_TRA_NCC']);
    assert.match(sinhRa.GIAI_PHONG_CACH_LY, /^PCL-\d{4}$/);
    assert.match(sinhRa.XUAT_TRA_NCC, /^PX-/);

    // Cách ly về 0; 3 m về tồn thường ĐÚNG GIÁ đang nằm trong cách ly (11.000) → bình quân mới (1.250.000 + 33.000) / 103
    assert.deepEqual(await ton(h.vt), { soLuong: 103, giaTriTon: 1283000, donGiaBinhQuan: 12456.3107, soLuongCachLy: 0, giaTriCachLy: 0 });
    const [pcl] = await chon('SELECT Id, phieuThamChieu FROM dbo.PhieuNhapXuat WHERE maPhieu = :m', { m: sinhRa.GIAI_PHONG_CACH_LY });
    assert.equal(pcl.phieuThamChieu, h.tl.maPhieu);
    const the = await chon('SELECT loaiGiaoDich, loaiTon, tonTruoc, tonSau, donGiaVon FROM dbo.TheKho WHERE phieuId = :p ORDER BY Id', { p: pcl.Id });
    assert.deepEqual(the.map((t) => [t.loaiGiaoDich, t.loaiTon, t.tonTruoc, t.tonSau, t.donGiaVon]),
      [['XUAT', 'CACH_LY', 8, 5, 11000], ['NHAP', 'THUONG', 100, 103, 11000]]);
    const [traNCC] = await chon("SELECT doiTac FROM dbo.PhieuNhapXuat WHERE maPhieu = :m", { m: sinhRa.XUAT_TRA_NCC });
    assert.equal(traNCC.doiTac, ncc.tenDoiTac);
  });

  it('F5.6 · theo dõi phiếu trả lại sau QC: đạt 3 / trả NCC 4 / huỷ 1, chờ QC 0, đủ 4 phiếu kho', async () => {
    const td = await theoDoi(h.tl);
    const t = td.theoHang[0];
    assert.deepEqual([t.daTra, t.qcDat, t.qcTraNCC, t.qcHuy, t.choQC], [8, 3, 4, 1, 0]);
    assert.deepEqual(td.phieuKho.map((p) => p.loaiPhieu).sort(), ['GIAI_PHONG_CACH_LY', 'NHAP_TRA_LAI', 'XUAT_HUY', 'XUAT_TRA_NCC']);
    assert.equal(td.phieuQC[0].daGhiKho, true);
  });

  it('US-QC-04 AC5 · phiếu đã ghi kho: đổi số liệu → đúng câu; gửi lại đúng số cũ thì chỉ cập nhật ghi chú', async () => {
    const doiSo = await suaQC(phieu.id, xuLy(h.tl, h.vt, { kiem: 8, dat: 4, traNCC: 3, huy: 1 }, { nhaCungCapId: ncc.id }));
    assert.equal(doiSo.status, 400);
    assert.equal(doiSo.body.message, 'Phiếu đã ghi kho (đã sinh phiếu nhập/xuất) — chỉ sửa được ghi chú. Sai sót thì lập phiếu kho điều chỉnh.');
    const truoc = await ton(h.vt);
    const ghiChu = await suaQC(phieu.id, xuLy(h.tl, h.vt, { kiem: 8, dat: 3, traNCC: 4, huy: 1 }, { nhaCungCapId: ncc.id, ghiChu: 'NCC hẹn đổi hàng tuần sau' }));
    assert.equal(ghiChu.status, 200, ghiChu.body.message);
    assert.equal(ghiChu.body.ghiChu, 'NCC hẹn đổi hàng tuần sau');
    assert.deepEqual(await ton(h.vt), truoc, 'không ghi kho lần hai');
    assert.equal(ghiChu.body.phieuKhoSinhRa.length, 3);
  });

  it('US-QC-04 AC2 · dồn hết vào "sửa lại" → KHÔNG sinh phiếu kho, hàng nằm lại cách ly; kiểm lại sau thì mới về tồn thường', async () => {
    // Số LẺ 6,5 m (ĐVT đo lường): phiếu QC hàng trả lại phải ghi được đúng số lẻ — nếu chỉ nhận số nguyên thì hàng kẹt mãi trong cách ly
    const h2 = await hangTrongCachLy('VT-QC04-SUA', 6.5);
    const res = await lapQC(xuLy(h2.tl, h2.vt, { kiem: 6.5, sua: 6.5 }, { ketQua: 'KHONG_DAT' }));
    assert.equal(res.status, 201, res.body.message);
    assert.deepEqual(res.body.phieuKhoSinhRa, []);
    assert.equal(res.body.daGhiKho, true, 'đã kết luận thì khoá — kiểm lại bằng phiếu mới');
    assert.equal((await ton(h2.vt)).soLuongCachLy, 6.5);
    assert.equal((await theoDoi(h2.tl)).theoHang[0].choQC, 6.5, '"sửa lại" vẫn là chờ QC');

    // Quá 4 chữ số thập phân → từ chối. Số lẻ cộng không tròn trong máy (0,1 + 4,1 + 2,3 = 6,499999999999999) vẫn phải khớp số kiểm 6,5
    const leQua = await lapQC(xuLy(h2.tl, h2.vt, { kiem: 6.5, dat: 6.49999 }, { ketQua: 'DAT' }));
    assert.equal(leQua.status, 400);
    assert.match(leQua.body.message, /tối đa 4 chữ số thập phân/);
    const lai = await lapQC(xuLy(h2.tl, h2.vt, { kiem: 6.5, dat: 0.1, sua: 4.1, huy: 2.3 }, { ketQua: 'DUYET_MOT_PHAN' }));
    assert.equal(lai.status, 201, lai.body.message);
    assert.deepEqual(lai.body.phieuKhoSinhRa.map((p) => p.loaiPhieu).sort(), ['GIAI_PHONG_CACH_LY', 'XUAT_HUY']);
    let t = await ton(h2.vt);
    assert.deepEqual([t.soLuong, t.soLuongCachLy], [100.1, 4.1]);
    assert.equal((await theoDoi(h2.tl)).theoHang[0].choQC, 4.1);

    const lan3 = await lapQC(xuLy(h2.tl, h2.vt, { kiem: 4.1, dat: 4.1 }, { ketQua: 'DAT' }));
    assert.equal(lan3.status, 201, lan3.body.message);
    t = await ton(h2.vt);
    assert.deepEqual([t.soLuong, t.soLuongCachLy], [104.2, 0]);
  });

  it('US-QC-04 AC3 · có trả NCC mà chưa chọn nhà cung cấp → đúng câu; chọn đối tác không phải NCC → 400', async () => {
    const h3 = await hangTrongCachLy('VT-QC04-NCC', 4);
    const res = await lapQC(xuLy(h3.tl, h3.vt, { kiem: 4, traNCC: 2, dat: 2 }));
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Có hàng trả nhà cung cấp — phải chọn nhà cung cấp');
    const daiLy = await api().post('/api/doitac').set(auth(tk.ADMIN)).send({ maDoiTac: 'DL-QC04', tenDoiTac: 'Đại lý thử', loaiDoiTac: 'DAI_LY' });
    assert.equal(daiLy.status, 201, daiLy.body.message);
    const sai = await lapQC(xuLy(h3.tl, h3.vt, { kiem: 4, traNCC: 2, dat: 2 }, { nhaCungCapId: daiLy.body.id }));
    assert.equal(sai.body.message, 'Nhà cung cấp phải là đối tác loại NCC đang hoạt động');
    assert.equal((await ton(h3.vt)).soLuongCachLy, 4, 'bị từ chối thì không động kho');
  });

  it('US-QC-04 AC4 · còn chờ QC 5 mà kiểm 6 → đúng câu', async () => {
    const h4 = await hangTrongCachLy('VT-QC04-VUOT', 8);
    assert.equal((await lapQC(xuLy(h4.tl, h4.vt, { kiem: 3, dat: 3 }, { ketQua: 'DAT' }))).status, 201);
    const res = await lapQC(xuLy(h4.tl, h4.vt, { kiem: 6, dat: 6 }, { ketQua: 'DAT' }));
    assert.equal(res.status, 400);
    assert.equal(res.body.message, '[VT-QC04-VUOT] Hàng thử VT-QC04-VUOT: kiểm 6 vượt số đang chờ xử lý 5');
  });

  it('US-QC-04 AC6 · phiếu đầu vào / đầu ra ghi số trả NCC → đúng câu', async () => {
    const res = await lapQC({
      loaiKiemDinh: 'DAU_VAO', ketQua: 'DUYET_MOT_PHAN',
      danhSachKiemTra: [{ hangHoaId: h.vt, soLuongKiemTra: 5, soLuongDat: 4, soLuongTraNCC: 1 }],
    });
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Dòng 1: chỉ phiếu xử lý hàng trả lại mới ghi được trả nhà cung cấp');
  });

  it('F4.6 · điều kiện phiếu: kiểm xác suất, thiếu / sai loại / chưa hoàn tất phiếu trả lại, mặt hàng lạ, tổng ≠ số kiểm → 400', async () => {
    const h5 = await hangTrongCachLy('VT-QC04-DK', 4);
    const xacSuat = await lapQC(xuLy(h5.tl, h5.vt, { kiem: 4, dat: 4 }, { hinhThucKiem: 'XAC_SUAT' }));
    assert.match(xacSuat.body.message, /phải kiểm toàn bộ/);
    assert.equal((await lapQC({ ...xuLy(h5.tl, h5.vt, { kiem: 1, dat: 1 }), phieuDeNghiId: undefined })).body.message,
      'Phiếu xử lý hàng trả lại phải chọn phiếu trả lại (PDTL)');
    const xuat = (await api().get('/api/phieudenghi?loaiPhieu=XUAT_NVL&trangThai=HOAN_THANH&limit=1').set(auth(tk.THU_KHO))).body.data[0];
    assert.equal((await lapQC(xuLy(xuat, h5.vt, { kiem: 1, dat: 1 }))).body.message, 'Phiếu được xử lý phải là phiếu Trả lại sản xuất');
    const choDuyet = await api().post('/api/phieudenghi').set(auth(tk.QUAN_DOC)).send({
      loaiPhieu: 'TRA_LAI_SX', phieuXuatGocId: h5.tl.phieuXuatGocId, toSanXuatId: dm.toMay, khoXuatId: dm.kho, lyDo: 'Lỗi',
      danhSachHang: [{ hangHoaId: h5.vt, slCan: 1 }],
    });
    assert.equal(choDuyet.status, 201, choDuyet.body.message);
    assert.equal((await lapQC(xuLy(choDuyet.body, h5.vt, { kiem: 1, dat: 1 }))).body.message,
      `Phiếu ${choDuyet.body.maPhieu} chưa hoàn tất — hàng chưa vào khu cách ly`);
    const la = await taoHang('VT-QC04-LA');
    assert.equal((await lapQC(xuLy(h5.tl, la, { kiem: 1, dat: 1 }))).body.message,
      `Dòng 1: [VT-QC04-LA] Hàng thử VT-QC04-LA không có trong phiếu ${h5.tl.maPhieu}`);
    assert.equal((await lapQC(xuLy(h5.tl, h5.vt, { kiem: 4, dat: 1, traNCC: 1 }, { nhaCungCapId: ncc.id }))).body.message,
      'Dòng 1: đạt (1) + sửa lại (0) + huỷ (0) + trả NCC (1) phải bằng số kiểm tra (4)');
    assert.equal((await ton(h5.vt)).soLuongCachLy, 4);
  });

  it('F4.6 · phiếu NHÁP không động kho; sửa thành kết luận thì ghi kho đúng lúc đó (một lần)', async () => {
    const h6 = await hangTrongCachLy('VT-QC04-NHAP', 5);
    const nhap = await lapQC(xuLy(h6.tl, h6.vt, { kiem: 5, dat: 5 }, { ketQua: 'CHO_KIEM_TRA' }));
    assert.equal(nhap.status, 201, nhap.body.message);
    assert.equal(nhap.body.daGhiKho, false);
    assert.equal((await ton(h6.vt)).soLuongCachLy, 5);
    assert.equal((await theoDoi(h6.tl)).theoHang[0].choQC, 5, 'nháp không trừ chờ QC');

    const ketLuan = await suaQC(nhap.body.id, xuLy(h6.tl, h6.vt, { kiem: 5, dat: 5 }, { ketQua: 'DAT' }));
    assert.equal(ketLuan.status, 200, ketLuan.body.message);
    assert.equal(ketLuan.body.daGhiKho, true);
    assert.equal(ketLuan.body.phieuKhoSinhRa.length, 1);
    const t = await ton(h6.vt);
    assert.deepEqual([t.soLuong, t.soLuongCachLy], [105, 0]);
  });

  it('F4.6 · hai phiếu QC cùng lúc trên một phiếu trả lại: người sau chờ người trước (khoá PDTL), không vượt số chờ QC', async () => {
    const h7 = await hangTrongCachLy('VT-QC04-DONGTHOI', 8);
    const t0 = await sequelize.transaction(); // người A đang lập phiếu kết luận cả 8 m
    let resB;
    try {
      await khoaPhieu(h7.tl.id, t0);
      const batDau = Date.now();
      const phanHoiB = lapQC(xuLy(h7.tl, h7.vt, { kiem: 8, dat: 8 }, { ketQua: 'DAT' })).then((r) => r);
      await new Promise((r) => setTimeout(r, 500));
      const a = await KiemTraChatLuong.create({
        maKiemTra: 'QC-T-TRALAI', loaiKiemDinh: 'HANG_TRA_LAI', hinhThucKiem: 'TOAN_BO', ketQua: 'DAT',
        nguoiKiemId: 4, phieuDeNghiId: h7.tl.id,
      }, { transaction: t0 });
      await QCChiTiet.create({ kiemTraId: a.id, hangHoaId: h7.vt, soLuongLo: 8, soLuongKiemTra: 8, soLuongDat: 8 }, { transaction: t0 });
      await t0.commit();
      resB = await phanHoiB;
      assert.ok(Date.now() - batDau >= 450, 'B phải chờ A nhả khoá');
    } catch (err) {
      if (!t0.finished) await t0.rollback();
      throw err;
    }
    assert.equal(resB.status, 400);
    assert.equal(resB.body.message, '[VT-QC04-DONGTHOI] Hàng thử VT-QC04-DONGTHOI: kiểm 8 vượt số đang chờ xử lý 0');
    assert.equal((await ton(h7.vt)).soLuongCachLy, 8, 'B không xả kho');
  });
});
