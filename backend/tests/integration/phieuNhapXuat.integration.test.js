import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../../server.js';
import { setupTestDB, teardownTestDB, clearTestDB } from './setup.js';
import NguoiDung from '../../models/NguoiDung.js';
import HangHoa from '../../models/HangHoa.js';
import TonKho from '../../models/TonKho.js';
import TheKho from '../../models/TheKho.js';

test('Phiếu Nhập Xuất Integration Tests', async (t) => {
  await setupTestDB();

  t.afterEach(async () => {
    await clearTestDB();
  });

  t.after(async () => {
    await teardownTestDB();
  });

  await t.test('Flow: Tạo Phiếu Nhập -> Kiểm tra tồn kho & Thẻ kho -> Tạo Phiếu Xuất', async () => {
    // 1. Tạo Thủ Kho & Lấy token
    await NguoiDung.create({
      maNhanVien: 'TK01',
      hoTen: 'Thủ Kho',
      email: 'thukho@test.com',
      matKhau: '123456',
      vaiTro: 'THU_KHO'
    });
    const loginRes = await request(app).post('/api/auth/login').send({ email: 'thukho@test.com', matKhau: '123456' });
    const token = loginRes.body.token;

    // 2. Tạo Hàng hóa trực tiếp qua Mongoose (vì THU_KHO bị chặn tạo Hàng Hóa)
    const hhRes = await HangHoa.create({
      maHangHoa: 'VT_KHO_01', 
      tenHangHoa: 'Vật tư test kho', 
      loaiHangHoa: 'VAT_TU', 
      donViTinh: 'cái'
    });
    
    const hangHoaId = hhRes._id;

    // 3. Nhập Kho
    const phieuNhapRes = await request(app)
      .post('/api/phieunhapxuat')
      .set('Authorization', `Bearer ${token}`)
      .send({
        loaiPhieu: 'NHAP_MUA',
        phieuThamChieu: 'PO-001',
        danhSachHang: [{ hangHoa: hangHoaId, soLuong: 100, donGia: 5000 }], // NHAP_MUA bắt buộc donGia > 0
        ghiChu: 'Nhập mua lần đầu'
      });

    assert.equal(phieuNhapRes.statusCode, 201);
    assert.match(phieuNhapRes.body.maPhieu, /^PN-/);

    // Xác minh DB Tồn kho
    const tonKhoSauNhap = await TonKho.findOne({ hangHoa: hangHoaId });
    assert.equal(tonKhoSauNhap.soLuong, 100);

    // Xác minh Thẻ kho
    const theKhoNhap = await TheKho.findOne({ phieu: phieuNhapRes.body._id });
    assert.equal(theKhoNhap.loaiGiaoDich, 'NHAP');
    assert.equal(theKhoNhap.tonTruoc, 0);
    assert.equal(theKhoNhap.soLuongGiaoDich, 100);
    assert.equal(theKhoNhap.tonSau, 100);

    // 4. Xuất Kho hợp lệ
    const phieuXuatRes = await request(app)
      .post('/api/phieunhapxuat')
      .set('Authorization', `Bearer ${token}`)
      .send({
        loaiPhieu: 'XUAT_SAN_XUAT',
        danhSachHang: [{ hangHoa: hangHoaId, soLuong: 30 }]
      });

    assert.equal(phieuXuatRes.statusCode, 201);
    assert.match(phieuXuatRes.body.maPhieu, /^PX-/);

    const tonKhoSauXuat = await TonKho.findOne({ hangHoa: hangHoaId });
    assert.equal(tonKhoSauXuat.soLuong, 70); // 100 - 30

    // 5. Thử xuất âm -> Bị chặn
    const xuatAmRes = await request(app)
      .post('/api/phieunhapxuat')
      .set('Authorization', `Bearer ${token}`)
      .send({
        loaiPhieu: 'XUAT_SAN_XUAT',
        danhSachHang: [{ hangHoa: hangHoaId, soLuong: 80 }] // Vượt tồn (70)
      });

    assert.equal(xuatAmRes.statusCode, 400);
    assert.match(xuatAmRes.body.message, /không đủ tồn kho/i);

    // Chắc chắn DB rollback
    const tonKhoKhongDoi = await TonKho.findOne({ hangHoa: hangHoaId });
    assert.equal(tonKhoKhongDoi.soLuong, 70);
  });
});
