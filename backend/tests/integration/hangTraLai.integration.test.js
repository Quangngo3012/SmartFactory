// Vòng hàng lỗi SX trả lại: xuất NVL → trả lại (cách ly) → xuất bù → QC đạt / sửa / huỷ / trả NCC.
// Chạy trên DB qlsx_test (setup.js), xoá sạch sau khi xong.
import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../../server.js';
import { setupTestDB, teardownTestDB } from './setup.js';
import NguoiDung from '../../models/NguoiDung.js';
import HangHoa from '../../models/HangHoa.js';
import TonKho from '../../models/TonKho.js';
import TheKho from '../../models/TheKho.js';
import DoiTac from '../../models/DoiTac.js';
import PhieuNhapXuat from '../../models/PhieuNhapXuat.js';

test('Vòng hàng lỗi SX trả lại', { timeout: 300000 }, async (t) => {
  await setupTestDB();
  t.after(async () => { await teardownTestDB(); });

  await NguoiDung.create([
    { maNhanVien: 'TK01', hoTen: 'Thủ Kho', email: 'thukho@test.com', matKhau: '123456', vaiTro: 'THU_KHO' },
    { maNhanVien: 'QC01', hoTen: 'QC', email: 'qc@test.com', matKhau: '123456', vaiTro: 'QA_QC' },
  ]);
  const dangNhap = async (email) =>
    (await request(app).post('/api/auth/login').send({ email, matKhau: '123456' })).body.token;
  const tkKho = await dangNhap('thukho@test.com');
  const tkQC = await dangNhap('qc@test.com');

  const goi = (method, url, token, body) => {
    const r = request(app)[method](url).set('Authorization', `Bearer ${token}`);
    return body ? r.send(body) : r;
  };

  const hh = await HangHoa.create({ maHangHoa: 'VT01', tenHangHoa: 'Vải test', loaiHangHoa: 'VAT_TU', donViTinh: 'Met' });
  const ncc = await DoiTac.create({ maDoiTac: 'NCC01', tenDoiTac: 'NCC Vải A', loaiDoiTac: 'NCC' });
  await TonKho.create({ hangHoa: hh._id, soLuong: 100, donGiaBinhQuan: 2000, giaTriTon: 200000 });
  const dong = (sl, extra = {}) => ({ hangHoa: hh._id, maHang: 'VT01', tenHang: 'Vải test', dvt: 'Met', slCan: sl, ...extra });

  const duyetVaHoanTat = async (id) => {
    const d = await goi('put', `/api/phieudenghi/${id}/duyet`, tkKho, {});
    assert.equal(d.statusCode, 200, d.body.message);
    return goi('put', `/api/phieudenghi/${id}/hoantat`, tkKho);
  };

  // ── 1. Xuất NVL 100 @2000 ────────────────────────────────────────────────
  const pdnx = await goi('post', '/api/phieudenghi', tkKho, {
    loaiPhieu: 'XUAT_NVL', boPhan: 'Tổ May', khoXuat: 'Kho Tổng', danhSachHang: [dong(100)],
  });
  assert.equal(pdnx.statusCode, 201);
  const idXuat = pdnx.body._id;

  await t.test('chưa hoàn tất xuất thì không trả lại được', async () => {
    const r = await goi('post', '/api/phieudenghi', tkKho, {
      loaiPhieu: 'TRA_LAI_SX', phieuXuatGoc: idXuat, lyDo: 'lỗi', danhSachHang: [dong(5)],
    });
    assert.equal(r.statusCode, 400);
    assert.match(r.body.message, /chưa hoàn tất/);
  });

  const htXuat = await duyetVaHoanTat(idXuat);
  assert.equal(htXuat.statusCode, 200, htXuat.body.message);

  // Giá thay đổi sau khi xuất: nhập mua thêm 50 @3000 — hàng trả lại vẫn phải về theo giá 2000
  await TonKho.updateOne({ hangHoa: hh._id }, { soLuong: 50, donGiaBinhQuan: 3000, giaTriTon: 150000 });

  let idTraLai;
  await t.test('phiếu trả lại: chặn vượt số đã xuất, bắt buộc lý do, tính cả phiếu đang chờ', async () => {
    const vuot = await goi('post', '/api/phieudenghi', tkKho, {
      loaiPhieu: 'TRA_LAI_SX', phieuXuatGoc: idXuat, lyDo: 'lỗi', danhSachHang: [dong(120)],
    });
    assert.equal(vuot.statusCode, 400);

    const khongLyDo = await goi('post', '/api/phieudenghi', tkKho, {
      loaiPhieu: 'TRA_LAI_SX', phieuXuatGoc: idXuat, danhSachHang: [dong(15)],
    });
    assert.equal(khongLyDo.statusCode, 400);

    const ok = await goi('post', '/api/phieudenghi', tkKho, {
      loaiPhieu: 'TRA_LAI_SX', phieuXuatGoc: idXuat, lyDo: 'Vải loang màu', boPhan: 'Tổ May', danhSachHang: [dong(15)],
    });
    assert.equal(ok.statusCode, 201, ok.body.message);
    assert.match(ok.body.maPhieu, /^PDTL-/);
    idTraLai = ok.body._id;

    // 15 đang chờ + 90 = 105 > 100 đã xuất
    const vuotDoPhieuCho = await goi('post', '/api/phieudenghi', tkKho, {
      loaiPhieu: 'TRA_LAI_SX', phieuXuatGoc: idXuat, lyDo: 'lỗi', danhSachHang: [dong(90)],
    });
    assert.equal(vuotDoPhieuCho.statusCode, 400);

    const buSom = await goi('post', '/api/phieudenghi', tkKho, {
      loaiPhieu: 'XUAT_NVL', phieuTraLai: idTraLai, danhSachHang: [dong(15)],
    });
    assert.equal(buSom.statusCode, 400, 'chưa hoàn tất trả lại thì chưa xuất bù được');
  });

  await t.test('hoàn tất trả lại → vào cách ly theo giá xuất gốc, không đụng tồn thường', async () => {
    const r = await duyetVaHoanTat(idTraLai);
    assert.equal(r.statusCode, 200, r.body.message);

    const tk = await TonKho.findOne({ hangHoa: hh._id });
    assert.equal(tk.soLuong, 50);
    assert.equal(tk.donGiaBinhQuan, 3000);
    assert.equal(tk.giaTriTon, 150000);
    assert.equal(tk.soLuongCachLy, 15);
    assert.equal(tk.giaTriCachLy, 30000);

    const pnx = await PhieuNhapXuat.findOne({ phieuThamChieu: r.body.maPhieu });
    assert.equal(pnx.loaiPhieu, 'NHAP_TRA_LAI');
    const dongTK = await TheKho.findOne({ phieu: pnx._id });
    assert.equal(dongTK.loaiTon, 'CACH_LY');
    assert.equal(dongTK.tonTruoc, 0);
    assert.equal(dongTK.tonSau, 15);
    assert.equal(dongTK.donGiaVon, 2000);

    const td = await goi('get', `/api/phieudenghi/${idXuat}/theo-doi`, tkKho);
    assert.equal(td.body.theoHang[0].daXuat, 100);
    assert.equal(td.body.theoHang[0].daTra, 15);
    assert.equal(td.body.theoHang[0].conTraDuoc, 85);
  });

  await t.test('hàng cách ly không xuất được', async () => {
    const x = await goi('post', '/api/phieudenghi', tkKho, { loaiPhieu: 'XUAT_NVL', danhSachHang: [dong(60)] });
    assert.equal(x.statusCode, 201);
    const r = await duyetVaHoanTat(x.body._id);
    assert.equal(r.statusCode, 400);
    assert.match(r.body.message, /không đủ tồn/);
    await goi('put', `/api/phieudenghi/${x.body._id}/tuchoi`, tkKho, {});
  });

  await t.test('xuất bù: tối đa bằng số đã trả', async () => {
    const vuot = await goi('post', '/api/phieudenghi', tkKho, {
      loaiPhieu: 'XUAT_NVL', phieuTraLai: idTraLai, danhSachHang: [dong(16)],
    });
    assert.equal(vuot.statusCode, 400);

    const ok = await goi('post', '/api/phieudenghi', tkKho, {
      loaiPhieu: 'XUAT_NVL', phieuTraLai: idTraLai, danhSachHang: [dong(15)],
    });
    assert.equal(ok.statusCode, 201, ok.body.message);
    const r = await duyetVaHoanTat(ok.body._id);
    assert.equal(r.statusCode, 200, r.body.message);

    const tk = await TonKho.findOne({ hangHoa: hh._id });
    assert.equal(tk.soLuong, 35);
    assert.equal(tk.soLuongCachLy, 15);

    const td = await goi('get', `/api/phieudenghi/${idTraLai}/theo-doi`, tkKho);
    assert.equal(td.body.theoHang[0].daXuatBu, 15);
    assert.equal(td.body.theoHang[0].conXuatBu, 0);
    assert.equal(td.body.theoHang[0].choQC, 15);
  });

  let idQC1;
  await t.test('QC kết luận 4 hướng → sinh đúng phiếu kho, khoá phiếu', async () => {
    const dongQC = { hangHoa: hh._id, soLuongKiemTra: 15, soLuongDat: 5, soLuongSuaLai: 3, soLuongHuy: 2, soLuongTraNCC: 5 };
    const thieuNCC = await goi('post', '/api/qaqc', tkQC, {
      loaiKiemDinh: 'HANG_TRA_LAI', phieuDeNghi: idTraLai, ketQua: 'DUYET_MOT_PHAN', danhSachKiemTra: [dongQC],
    });
    assert.equal(thieuNCC.statusCode, 400);
    assert.match(thieuNCC.body.message, /nhà cung cấp/);

    const lechTong = await goi('post', '/api/qaqc', tkQC, {
      loaiKiemDinh: 'HANG_TRA_LAI', phieuDeNghi: idTraLai, nhaCungCap: ncc._id, ketQua: 'DUYET_MOT_PHAN',
      danhSachKiemTra: [{ ...dongQC, soLuongDat: 6 }],
    });
    assert.equal(lechTong.statusCode, 400);

    const ok = await goi('post', '/api/qaqc', tkQC, {
      loaiKiemDinh: 'HANG_TRA_LAI', phieuDeNghi: idTraLai, nhaCungCap: ncc._id, ketQua: 'DUYET_MOT_PHAN',
      danhSachKiemTra: [dongQC],
    });
    assert.equal(ok.statusCode, 201, ok.body.message);
    assert.equal(ok.body.daGhiKho, true);
    assert.equal(ok.body.phieuKhoSinhRa.length, 3);
    idQC1 = ok.body._id;

    const loai = (await PhieuNhapXuat.find({ _id: { $in: ok.body.phieuKhoSinhRa } })).map(p => p.loaiPhieu).sort();
    assert.deepEqual(loai, ['GIAI_PHONG_CACH_LY', 'XUAT_HUY', 'XUAT_TRA_NCC']);
    const traNCC = await PhieuNhapXuat.findOne({ _id: { $in: ok.body.phieuKhoSinhRa }, loaiPhieu: 'XUAT_TRA_NCC' });
    assert.equal(traNCC.doiTac, 'NCC Vải A');

    const tk = await TonKho.findOne({ hangHoa: hh._id });
    assert.equal(tk.soLuong, 40);            // 35 + 5 đạt
    assert.equal(tk.giaTriTon, 115000);      // 35×3000 + 5×2000
    assert.equal(tk.donGiaBinhQuan, 2875);
    assert.equal(tk.soLuongCachLy, 3);       // chỉ còn hàng sửa lại
    assert.equal(tk.giaTriCachLy, 6000);

    const sua = await goi('put', `/api/qaqc/${idQC1}`, tkQC, { ketQua: 'DAT' });
    assert.equal(sua.statusCode, 400, 'phiếu đã ghi kho phải bị khoá');
  });

  await t.test('kiểm lại hàng sửa: không vượt phần chờ, xử lý xong thì cách ly về 0', async () => {
    const vuot = await goi('post', '/api/qaqc', tkQC, {
      loaiKiemDinh: 'HANG_TRA_LAI', phieuDeNghi: idTraLai, ketQua: 'DAT',
      danhSachKiemTra: [{ hangHoa: hh._id, soLuongKiemTra: 4, soLuongDat: 4 }],
    });
    assert.equal(vuot.statusCode, 400);

    const ok = await goi('post', '/api/qaqc', tkQC, {
      loaiKiemDinh: 'HANG_TRA_LAI', phieuDeNghi: idTraLai, ketQua: 'DAT',
      danhSachKiemTra: [{ hangHoa: hh._id, soLuongKiemTra: 3, soLuongDat: 3 }],
    });
    assert.equal(ok.statusCode, 201, ok.body.message);

    const tk = await TonKho.findOne({ hangHoa: hh._id });
    assert.equal(tk.soLuong, 43);
    assert.equal(tk.soLuongCachLy, 0);
    assert.equal(tk.giaTriCachLy, 0);

    const td = await goi('get', `/api/phieudenghi/${idTraLai}/theo-doi`, tkKho);
    const h = td.body.theoHang[0];
    assert.deepEqual([h.qcDat, h.qcHuy, h.qcTraNCC, h.choQC], [8, 2, 5, 0]);
  });

  await t.test('QC xuất kho kiểm xác suất + chặn trả NCC ngoài phiếu hàng trả lại', async () => {
    const loMau = await goi('post', '/api/qaqc', tkQC, {
      loaiKiemDinh: 'XUAT_KHO', hinhThucKiem: 'XAC_SUAT', phieuDeNghi: idXuat, ketQua: 'DAT',
      danhSachKiemTra: [{ hangHoa: hh._id, soLuongLo: 5, soLuongKiemTra: 10, soLuongDat: 10 }],
    });
    assert.equal(loMau.statusCode, 400);

    const ok = await goi('post', '/api/qaqc', tkQC, {
      loaiKiemDinh: 'XUAT_KHO', hinhThucKiem: 'XAC_SUAT', phieuDeNghi: idXuat, ketQua: 'DAT',
      danhSachKiemTra: [{ hangHoa: hh._id, soLuongLo: 100, soLuongKiemTra: 10, soLuongDat: 10 }],
    });
    assert.equal(ok.statusCode, 201, ok.body.message);
    assert.equal(ok.body.danhSachKiemTra[0].soLuongLo, 100);

    const traNCCSaiLoai = await goi('post', '/api/qaqc', tkQC, {
      loaiKiemDinh: 'DAU_VAO', ketQua: 'DUYET_MOT_PHAN',
      danhSachKiemTra: [{ hangHoa: hh._id, soLuongKiemTra: 10, soLuongDat: 8, soLuongTraNCC: 2 }],
    });
    assert.equal(traNCCSaiLoai.statusCode, 400);
  });

  await t.test('báo cáo NXT không tính giao dịch cách ly', async () => {
    const r = await goi('get', '/api/tonkho/baocao', tkKho);
    assert.equal(r.statusCode, 200);
    const dongBC = r.body.find(x => String(x._id) === String(hh._id));
    // Thường: xuất 100 + xuất bù 15; nhập 5 + 3 từ QC đạt. Cách ly (15 vào, 15 ra) không tính.
    assert.equal(dongBC.xuatTrongKy, 115);
    assert.equal(dongBC.nhapTrongKy, 8);
  });
});
