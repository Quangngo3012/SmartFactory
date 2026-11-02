// S4 (schema v5) — tổ sản xuất / kho gắn vào chứng từ bằng KHOÁ NGOẠI. Kiểm ở ứng dụng để trả đúng câu tiếng Việt
// (lọt qua thì CSDL vẫn chặn bằng FK). Gắn MỚI chỉ được tổ / kho đang dùng; chứng từ cũ đang trỏ vào một tổ / kho đã ngừng
// sử dụng vẫn sửa được các phần khác (truyền `hienTai` = id đang lưu → không kiểm lại trạng thái).
import { ToSanXuat, Kho } from '../models/DanhMuc.js';
import { LoiNghiepVu } from './loi.js';

export async function layToSanXuat(id, { batBuoc = true, hienTai = null, transaction } = {}) {
  if (!id) {
    if (batBuoc) throw new LoiNghiepVu(400, 'Vui lòng chọn tổ sản xuất'); // US-QD-03 AC3
    return null;
  }
  const to = await ToSanXuat.findByPk(id, { transaction });
  if (!to) throw new LoiNghiepVu(400, 'Không tìm thấy tổ sản xuất');
  if (!to.trangThai && to.id !== hienTai) throw new LoiNghiepVu(400, `Tổ "${to.tenTo}" đã ngừng sử dụng`);
  return to;
}

export async function layKho(id, { batBuoc = true, nhan = 'kho', hienTai = null, transaction } = {}) {
  if (!id) {
    if (batBuoc) throw new LoiNghiepVu(400, `Vui lòng chọn ${nhan}`);
    return null;
  }
  const kho = await Kho.findByPk(id, { transaction });
  if (!kho) throw new LoiNghiepVu(400, `Không tìm thấy ${nhan}`);
  if (!kho.trangThai && kho.id !== hienTai) throw new LoiNghiepVu(400, `Kho "${kho.tenKho}" đã ngừng sử dụng`);
  return kho;
}
