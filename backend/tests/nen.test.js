// M1 · Nền tảng: kết nối SQL Server, ngày giờ, tiếng Việt, số thập phân, sinh mã, ràng buộc → HTTP, API nền.
// Chạy trên QLSX_XuongGT_Test vừa được tạo lại từ DATN/sql/*.sql (npm test tự gọi db:test trước).
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { QueryTypes } from 'sequelize';
import app from '../app.js';
import models from '../models/index.js';
import sequelize, { kiemTraKetNoi } from '../config/db.js';
import { sinhMa } from '../utils/sinhMa.js';
import { anhXaLoi } from '../middleware/errorMiddleware.js';

after(() => sequelize.close());

const chon = (sql, replacements) => sequelize.query(sql, { type: QueryTypes.SELECT, replacements });

// Chạy câu lệnh LẼ RA BỊ CSDL CHẶN trong transaction rồi ROLLBACK → không để lại dữ liệu
async function loiCua(sql) {
  const t = await sequelize.transaction();
  try {
    await sequelize.query(sql, { transaction: t });
  } catch (err) {
    return err;
  } finally {
    await t.rollback();
  }
  assert.fail(`CSDL lẽ ra phải chặn: ${sql}`);
}

describe('M1 · Kết nối SQL Server', () => {
  it('kết nối đúng CSDL kiểm thử bằng login riêng của ứng dụng', async () => {
    const tt = await kiemTraKetNoi();
    assert.equal(tt.csdl, 'QLSX_XuongGT_Test');
    assert.equal(tt.dangNhap, process.env.DB_USER);
  });

  it('ngày giờ không lệch 7 tiếng giữa ứng dụng và SYSDATETIME() của CSDL', async () => {
    const bayGio = new Date();
    const [r] = await chon('SELECT CAST(:t AS DATETIME2(3)) AS ungDungGhi, SYSDATETIME() AS csdlTuDien', { t: bayGio });
    assert.ok(Math.abs(r.ungDungGhi - bayGio) < 1000, `ghi / đọc lại lệch ${r.ungDungGhi - bayGio} ms`);
    assert.ok(Math.abs(r.csdlTuDien - bayGio) < 5000, `giờ CSDL lệch ${r.csdlTuDien - bayGio} ms`);
  });

  it('tiếng Việt có dấu giữ nguyên khi ghi và đọc', async () => {
    const chuoi = 'Lưng ghế 90 dày simili — Phôi đệm sơ sinh ẩỹờ';
    const [r] = await chon('SELECT :s AS s', { s: chuoi });
    assert.equal(r.s, chuoi);
    const [hh] = await chon("SELECT tenHangHoa FROM dbo.HangHoa WHERE maHangHoa = 'GT01-10004'");
    assert.equal(hh.tenHangHoa, 'Lưng ghế 90 dày simili màu Vàng');
  });

  it('DECIMAL(18,4) giữ đủ 4 số lẻ', async () => {
    const [r] = await chon('SELECT CAST(30612.2449 AS DECIMAL(18,4)) AS donGia, CAST(1650000.00 AS DECIMAL(18,2)) AS tien');
    assert.equal(Number(r.donGia), 30612.2449);
    assert.equal(Number(r.tien), 1650000);
  });
});

describe('M1 · Sinh mã chứng từ (sp_SinhMa)', () => {
  it('mã đúng dạng tiền tố + số, hai lần gọi không trùng', async () => {
    const a = await sinhMa('PDNX');
    const b = await sinhMa('PDNX');
    assert.match(a, /^PDNX-\d{4,}$/);
    assert.notEqual(a, b);
  });

  it('loại mã lạ → 400 kèm câu tiếng Việt từ thủ tục', async () => {
    await assert.rejects(sinhMa('XYZ'), (err) => {
      assert.deepEqual(anhXaLoi(err), { status: 400, message: 'Loại mã không có trong DanhMucMa' });
      return true;
    });
  });
});

describe('M1 · Ràng buộc của CSDL được chuyển thành lỗi 400 (lớp chặn cuối — K5)', () => {
  it('trùng mã hàng hoá', async () => {
    const err = await loiCua(`INSERT dbo.HangHoa (maHangHoa, tenHangHoa, loaiHangHoa, donViTinh)
                              VALUES ('GT01-10004', N'Trùng mã', 'VAT_TU', N'Cái')`);
    const kq = anhXaLoi(err);
    assert.equal(kq.status, 400);
    assert.match(kq.message, /UQ_HangHoa_ma/);
  });

  it('tồn kho âm', async () => {
    const err = await loiCua('UPDATE dbo.TonKho SET soLuong = -1 WHERE Id = (SELECT MIN(Id) FROM dbo.TonKho)');
    assert.deepEqual(anhXaLoi(err), { status: 400, message: 'Tồn kho không được âm' });
  });

  it('khoá ngoại tới mặt hàng không tồn tại', async () => {
    const err = await loiCua('INSERT dbo.TonKho (hangHoaId, soLuong) VALUES (999999, 1)');
    const kq = anhXaLoi(err);
    assert.equal(kq.status, 400);
    assert.match(kq.message, /FK_TonKho_HH/);
  });
});

describe('M1 · API nền', () => {
  it('GET /api/health → 200 khi CSDL trả lời', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { trangThai: 'ok', csdl: 'ok' });
  });

  it('đường dẫn không có → 404 dạng JSON', async () => {
    const res = await request(app).get('/api/khong-co-api-nay');
    assert.equal(res.status, 404);
    assert.match(res.body.message, /Không tìm thấy API/);
  });

  it('thân request không phải JSON hợp lệ → 400', async () => {
    const res = await request(app).post('/api/health').set('Content-Type', 'application/json').send('{"hoTen": ');
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Dữ liệu gửi lên không phải JSON hợp lệ');
  });

  it('gọi từ nguồn lạ (CORS) → 403', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'http://trang-la.example');
    assert.equal(res.status, 403);
  });
});

describe('M1 · Model Sequelize khớp bảng trong schema.sql', () => {
  const ds = Object.values(models);
  it('mọi model đã đăng ký có đúng tên bảng và đúng cột', { skip: ds.length === 0 && 'chưa có model nào (bắt đầu từ MOD-1)' }, async () => {
    for (const model of ds) {
      const cot = await chon('SELECT COLUMN_NAME AS ten, IS_NULLABLE AS choNull FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = :b',
        { b: model.getTableName() });
      assert.ok(cot.length > 0, `Không có bảng ${model.getTableName()}`);
      const cotCSDL = new Set(cot.map((c) => c.ten.toLowerCase()));
      const daDung = new Map(); // cột → thuộc tính đã trỏ tới
      for (const [ten, thuocTinh] of Object.entries(model.getAttributes())) {
        const tenCot = (thuocTinh.field || ten).toLowerCase();
        assert.ok(cotCSDL.has(tenCot), `${model.name}.${ten} → cột ${tenCot} không có trong bảng`);
        // Bắt lỗi dùng chung một object khai báo cho nhiều cột (Sequelize ghi field vào object → các cột trỏ về một chỗ)
        assert.ok(!daDung.has(tenCot), `${model.name}.${ten} và ${model.name}.${daDung.get(tenCot)} cùng trỏ về cột ${tenCot}`);
        daDung.set(tenCot, ten);
      }
    }
  });
});
