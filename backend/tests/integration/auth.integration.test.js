import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../../server.js';
import { setupTestDB, teardownTestDB, clearTestDB } from './setup.js';
import NguoiDung from '../../models/NguoiDung.js';

test('Auth Integration Tests', async (t) => {
  // Setup database once before tests run
  await setupTestDB();

  t.afterEach(async () => {
    // Clear data after each sub-test
    await clearTestDB();
  });

  t.after(async () => {
    // Teardown database when all tests finish
    await teardownTestDB();
  });

  await t.test('Login -> Use Token to Register new User', async () => {
    // 1. Tạo sẵn Admin trong DB
    await NguoiDung.create({
      maNhanVien: 'NV9999',
      hoTen: 'Master Admin',
      email: 'master@test.com',
      matKhau: '123456', // model sẽ tự hash
      vaiTro: 'ADMIN'
    });

    // 2. Đăng nhập để lấy token
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'master@test.com',
        matKhau: '123456'
      });

    assert.equal(loginRes.statusCode, 200);
    assert.equal(loginRes.body.email, 'master@test.com');
    const token = loginRes.body.token;
    assert.ok(token);

    // 3. Dùng token gọi /register
    const registerRes = await request(app)
      .post('/api/auth/register')
      .set('Authorization', `Bearer ${token}`)
      .send({
        hoTen: 'New Staff',
        email: 'staff@test.com',
        matKhau: 'abcdef',
        vaiTro: 'QA_QC'
      });
      
    assert.equal(registerRes.statusCode, 201);
    assert.equal(registerRes.body.email, 'staff@test.com');
    assert.equal(registerRes.body.vaiTro, 'QA_QC');
    
    // 4. Đăng nhập sai mật khẩu
    const failLoginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'master@test.com',
        matKhau: 'wrongpass'
      });

    assert.equal(failLoginRes.statusCode, 401);
    assert.match(failLoginRes.body.message, /Email hoặc mật khẩu không hợp lệ/i);
  });
});
