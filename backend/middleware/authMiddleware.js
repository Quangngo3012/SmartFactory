// F1.6 — bảo vệ & phân quyền, đặt ở TỪNG route (SRS D10). Ẩn menu ở giao diện không phải bảo mật.
import jwt from 'jsonwebtoken';
import NguoiDung from '../models/NguoiDung.js';
import { LoiNghiepVu } from '../utils/loi.js';

// Đã đăng nhập chưa? Đọc lại tài khoản từ CSDL ở MỖI request → khoá tài khoản là token cũ mất hiệu lực ngay
// ở request kế tiếp (US-AD-02 AC1), dù JWT còn hạn 30 ngày.
export const protect = async (req, res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) throw new LoiNghiepVu(401, 'Không có quyền truy cập, không có token');

  let giaiMa;
  try {
    giaiMa = jwt.verify(header.slice(7), process.env.JWT_SECRET);
  } catch {
    throw new LoiNghiepVu(401, 'Không có quyền truy cập, token hỏng');
  }

  const nguoiDung = await NguoiDung.findByPk(giaiMa.id);
  if (!nguoiDung || nguoiDung.trangThai === 'TamKhoa') {
    throw new LoiNghiepVu(401, 'Không có quyền truy cập, tài khoản bị khóa hoặc không tồn tại');
  }
  req.user = nguoiDung;
  next();
};

// Route chỉ Quản trị (F1.3–F1.5) — câu thông báo riêng theo US-AD-01 AC4
export const admin = (req, res, next) => {
  if (req.user?.vaiTro !== 'ADMIN') throw new LoiNghiepVu(403, 'Chỉ Admin mới có quyền thực hiện hành động này');
  next();
};

export const authorizeRoles = (...vaiTro) => (req, res, next) => {
  if (!vaiTro.includes(req.user?.vaiTro)) {
    throw new LoiNghiepVu(403, `Quyền truy cập bị từ chối. Chỉ vai trò ${vaiTro.join(', ')} mới được phép.`);
  }
  next();
};

// Q3 (v6): các API "mọi vai trò xem" trước đây chỉ có protect → thêm vai trò mới là nó tự được vào.
// Tổ trưởng chỉ dùng phiếu đề nghị + tiến độ tổ, nên những API đó đổi sang 4 vai trò văn phòng.
export const VAI_TRO_VAN_PHONG = ['ADMIN', 'THU_KHO', 'QUAN_DOC', 'QA_QC'];
export const vanPhong = authorizeRoles(...VAI_TRO_VAN_PHONG);
