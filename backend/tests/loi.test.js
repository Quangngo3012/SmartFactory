// M1 · Ánh xạ lỗi → mã HTTP (không cần CSDL). Lỗi thật từ SQL Server được kiểm ở nen.test.js.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { anhXaLoi } from '../middleware/errorMiddleware.js';
import { LoiNghiepVu } from '../utils/loi.js';

describe('M1 · Ánh xạ lỗi tập trung', () => {
  it('lỗi nghiệp vụ giữ nguyên mã và câu thông báo', () => {
    assert.deepEqual(anhXaLoi(new LoiNghiepVu(400, 'Mã hàng hoá đã tồn tại')), { status: 400, message: 'Mã hàng hoá đã tồn tại' });
    assert.equal(anhXaLoi(new LoiNghiepVu(403, 'x')).status, 403);
  });

  it('JSON hỏng / quá 1 MB → 400', () => {
    assert.equal(anhXaLoi({ type: 'entity.parse.failed' }).status, 400);
    assert.equal(anhXaLoi({ type: 'entity.too.large' }).message, 'Dữ liệu gửi lên vượt quá 1 MB');
  });

  it('vi phạm CHECK có trong danh sách → câu tiếng Việt dễ hiểu', () => {
    const err = { name: 'SequelizeDatabaseError', parent: { number: 547, message: 'The UPDATE statement conflicted with the CHECK constraint "CK_TonKho_khongAm".' } };
    assert.deepEqual(anhXaLoi(err), { status: 400, message: 'Tồn kho không được âm' });
  });

  it('THROW 5xxxx từ thủ tục của đồ án → 400 kèm câu gốc', () => {
    const err = { name: 'SequelizeDatabaseError', parent: { number: 50001, message: 'Loại mã không có trong DanhMucMa' } };
    assert.deepEqual(anhXaLoi(err), { status: 400, message: 'Loại mã không có trong DanhMucMa' });
  });

  it('mất kết nối CSDL → 503', () => {
    assert.equal(anhXaLoi({ name: 'SequelizeConnectionRefusedError' }).status, 503);
  });

  it('lỗi không lường trước → 500, không lộ nội dung lỗi gốc trong message', () => {
    const kq = anhXaLoi(new Error('Invalid column name "abc"'));
    assert.equal(kq.status, 500);
    assert.doesNotMatch(kq.message, /column/);
  });
});
