import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../../server.js';
import { setupTestDB, teardownTestDB, clearTestDB } from './setup.js';
import NguoiDung from '../../models/NguoiDung.js';
import HangHoa from '../../models/HangHoa.js';
import DinhMucBOM from '../../models/DinhMucBOM.js';

test('BOM Integration Tests', async (t) => {
  await setupTestDB();

  t.afterEach(async () => {
    await clearTestDB();
  });

  t.after(async () => {
    await teardownTestDB();
  });

  await t.test('Flow: Tạo Hàng hóa -> Tạo BOM -> Lấy danh sách BOM', async () => {
    // 1. Tạo Admin & Lấy token
    await NguoiDung.create({
      maNhanVien: 'ADMIN01',
      hoTen: 'Admin',
      email: 'admin@test.com',
      matKhau: '123456',
      vaiTro: 'ADMIN'
    });
    const loginRes = await request(app).post('/api/auth/login').send({ email: 'admin@test.com', matKhau: '123456' });
    const token = loginRes.body.token;

    // 2. Tạo Hàng hóa (1 Thành phẩm, 2 Vật tư)
    const tpRes = await request(app)
      .post('/api/hanghoa')
      .set('Authorization', `Bearer ${token}`)
      .send({ maHangHoa: 'TP_TEST', tenHangHoa: 'Thành phẩm Test', loaiHangHoa: 'THANH_PHAM', donViTinh: 'cái' });
    
    const vt1Res = await request(app)
      .post('/api/hanghoa')
      .set('Authorization', `Bearer ${token}`)
      .send({ maHangHoa: 'VT_01', tenHangHoa: 'Vật tư 1', loaiHangHoa: 'VAT_TU', donViTinh: 'kg' });
      
    const vt2Res = await request(app)
      .post('/api/hanghoa')
      .set('Authorization', `Bearer ${token}`)
      .send({ maHangHoa: 'VT_02', tenHangHoa: 'Vật tư 2', loaiHangHoa: 'VAT_TU', donViTinh: 'm' });

    assert.equal(tpRes.statusCode, 201);
    assert.equal(vt1Res.statusCode, 201);

    // 3. Tạo BOM cho Thành phẩm Test
    const bomRes = await request(app)
      .post('/api/bom')
      .set('Authorization', `Bearer ${token}`)
      .send({
        thanhPhamId: tpRes.body._id,
        trangThai: 'DANG_SU_DUNG',
        danhSachVatTu: [
          { vatTuId: vt1Res.body._id, soLuong: 2, haoHut_PhanTram: 5 },
          { vatTuId: vt2Res.body._id, soLuong: 1.5, haoHut_PhanTram: 0 }
        ]
      });

    assert.equal(bomRes.statusCode, 201);
    assert.equal(bomRes.body.danhSachVatTu.length, 2);

    // 4. Lấy danh sách BOM
    const getRes = await request(app)
      .get('/api/bom')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(getRes.statusCode, 200);
    assert.equal(getRes.body.length, 1);
    assert.equal(getRes.body[0].thanhPhamId.maHangHoa, 'TP_TEST');
    // Ensure populate worked
    assert.ok(getRes.body[0].danhSachVatTu[0].vatTuId.maHangHoa);
  });
});
