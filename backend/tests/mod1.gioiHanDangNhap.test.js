// US-CH-01 AC4 — tách file riêng: bộ đếm giới hạn đăng nhập nằm trong bộ nhớ của tiến trình,
// node --test chạy mỗi file một tiến trình → đếm từ 0, không làm hỏng các ca đăng nhập ở file khác.
import { it, after } from 'node:test';
import assert from 'node:assert/strict';
import sequelize from '../config/db.js';
import { api } from './helpers/api.js';

after(() => sequelize.close());

it('US-CH-01 AC4 · quá 100 lần đăng nhập / 15 phút từ một máy → 429, câu có dấu', async () => {
  // Gửi email sai định dạng: bị validator chặn ngay (không tốn bcrypt) nhưng vẫn bị tính vào giới hạn
  for (let i = 0; i < 100; i++) {
    const res = await api().post('/api/auth/login').send({ email: 'x', matKhau: 'x' });
    assert.equal(res.status, 400);
  }
  const res = await api().post('/api/auth/login').send({ email: 'admin@demo.local', matKhau: 'Demo@2026' });
  assert.equal(res.status, 429);
  assert.equal(res.body.message, 'Đăng nhập quá nhiều lần, vui lòng thử lại sau.');
});
