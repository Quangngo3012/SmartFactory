// MOD-1 · Xác thực & Người dùng — SRS Bước 5 F1.1–F1.5, story US-CH-01, CH-02, AD-01, AD-02.
// Lỗi nghiệp vụ: throw LoiNghiepVu → middleware lỗi tập trung trả đúng mã + câu nguyên văn AC.
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Op } from 'sequelize';
import sequelize from '../config/db.js';
import NguoiDung from '../models/NguoiDung.js';
import { ToSanXuat } from '../models/DanhMuc.js';
import { LoiNghiepVu } from '../utils/loi.js';
import { layToSanXuat } from '../utils/danhMucHopLe.js';

const HAN_TOKEN = '30d'; // SRS D10
const SAI_DANG_NHAP = 'Email hoặc mật khẩu không hợp lệ';
// Hash giả để vẫn chạy bcrypt khi email không tồn tại → thời gian phản hồi như nhau, không dò được email nào có thật
const HASH_GIA = bcrypt.hashSync(randomUUID(), 10);

const taoToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: HAN_TOKEN });

const KEM_TO = [{ model: ToSanXuat, as: 'toSanXuat', attributes: ['id', 'maTo', 'tenTo'] }];
// Tổ trưởng: giao diện cần tên tổ để khoá ô "Bộ phận" và đặt tiêu đề trang Tiến độ tổ
const thongTinCongKhai = (nd) => ({
  id: nd.id, maNhanVien: nd.maNhanVien, hoTen: nd.hoTen, email: nd.email, vaiTro: nd.vaiTro,
  toSanXuatId: nd.toSanXuatId ?? null, toSanXuat: nd.toSanXuat ?? null,
});

// Q3 (v6): tổ trưởng bắt buộc gắn đúng một tổ đang dùng; vai trò khác không gắn tổ (CK_NguoiDung_toTruong).
// Sửa tài khoản tổ trưởng đang gắn tổ đã ngừng → vẫn giữ được (hienTai)
async function toCuaVaiTro(vaiTro, toSanXuatId, hienTai = null) {
  if (vaiTro !== 'TO_TRUONG') return null;
  if (!toSanXuatId) throw new LoiNghiepVu(400, 'Tài khoản tổ trưởng phải chọn tổ sản xuất');
  return (await layToSanXuat(toSanXuatId, { hienTai })).id;
}

async function timTheoId(id) {
  const nd = await NguoiDung.findByPk(id, { include: KEM_TO }); // hồ sơ của tổ trưởng trả kèm tên tổ
  if (!nd) throw new LoiNghiepVu(404, 'Không tìm thấy người dùng');
  return nd;
}

async function chanEmailTrung(email, boQuaId = null) {
  const where = boQuaId ? { email, id: { [Op.ne]: boQuaId } } : { email };
  if (await NguoiDung.count({ where })) throw new LoiNghiepVu(400, 'Email đã tồn tại');
}

// F1.1 · POST /api/auth/login — công khai, giới hạn 100 lần / 15 phút / IP (ở route)
export const loginUser = async (req, res) => {
  const { email, matKhau } = req.body;
  const nd = await NguoiDung.unscoped().findOne({ where: { email }, include: KEM_TO });

  let khop = false;
  if (nd) khop = await nd.khopMatKhau(matKhau);
  else await bcrypt.compare(matKhau, HASH_GIA);
  if (!khop) throw new LoiNghiepVu(401, SAI_DANG_NHAP); // cùng một câu cho sai email và sai mật khẩu (US-CH-01 AC2)

  // Kiểm khoá SAU khi so mật khẩu → người không biết mật khẩu không dò được tài khoản nào đang bị khoá
  if (nd.trangThai === 'TamKhoa') throw new LoiNghiepVu(401, 'Tài khoản của bạn đã bị khóa');

  res.json({ ...thongTinCongKhai(nd), token: taoToken(nd.id) });
};

// F1.3 · POST /api/auth/register — ADMIN
export const registerUser = async (req, res) => {
  const { hoTen, email, matKhau, vaiTro } = req.body;
  await chanEmailTrung(email);
  const toSanXuatId = await toCuaVaiTro(vaiTro, req.body.toSanXuatId);
  const matKhauBam = await NguoiDung.bamMatKhau(matKhau);

  // Mã nhân viên = 'NV' + Id: Id do CSDL cấp (IDENTITY) và không bao giờ cấp lại → mã của người đã xoá không bị trao cho
  // người mới (bản gốc "lấp số trống nhỏ nhất" làm rối lịch sử). Id chỉ biết sau INSERT nên ghi mã tạm rồi sửa,
  // cả hai bước trong MỘT transaction — không ai thấy mã tạm.
  const nd = await sequelize.transaction(async (t) => {
    const moi = await NguoiDung.create(
      { maNhanVien: `TMP-${randomUUID().slice(0, 16)}`, hoTen, email, matKhau: matKhauBam, vaiTro, toSanXuatId },
      { transaction: t },
    );
    moi.maNhanVien = `NV${String(moi.id).padStart(3, '0')}`;
    await moi.save({ transaction: t });
    return moi;
  });

  await nd.reload({ include: KEM_TO });
  res.status(201).json({ ...thongTinCongKhai(nd), trangThai: nd.trangThai });
};

// F1.4 · GET /api/auth/users — ADMIN. Mặc định model không đọc cột matKhau.
export const getUsers = async (req, res) => {
  const ds = await NguoiDung.findAll({ include: KEM_TO, order: [['maNhanVien', 'ASC']] });
  res.json(ds);
};

// F1.4 · PUT /api/auth/users/:id — ADMIN. API MỚI 🔧 (bản gốc không đổi được vai trò / đặt lại mật khẩu)
export const updateUser = async (req, res) => {
  const nd = await timTheoId(req.params.id);
  const { hoTen, email, vaiTro, matKhau } = req.body;

  if (vaiTro && vaiTro !== 'ADMIN' && nd.id === req.user.id) {
    throw new LoiNghiepVu(400, 'Bạn không thể tự hạ vai trò của chính mình');
  }
  if (email && email !== nd.email) await chanEmailTrung(email, nd.id);

  if (hoTen !== undefined) nd.hoTen = hoTen;
  if (email) nd.email = email;
  // Đổi vai trò khỏi tổ trưởng → tự bỏ gắn tổ; vẫn là tổ trưởng mà không gửi tổ → giữ tổ cũ
  if (vaiTro !== undefined || req.body.toSanXuatId !== undefined) {
    const vaiTroMoi = vaiTro || nd.vaiTro;
    const toGui = req.body.toSanXuatId !== undefined ? req.body.toSanXuatId : nd.toSanXuatId;
    nd.toSanXuatId = await toCuaVaiTro(vaiTroMoi, toGui, nd.toSanXuatId);
  }
  if (vaiTro) nd.vaiTro = vaiTro;
  if (matKhau) nd.set('matKhau', await NguoiDung.bamMatKhau(matKhau));
  await nd.save();

  res.json(await nd.reload({ include: KEM_TO })); // toJSON() bỏ matKhau
};

// F1.5 · PUT /api/auth/users/:id/status — ADMIN. Khoá ⇄ mở khoá, KHÔNG xoá → giữ lịch sử chứng từ
export const toggleUserStatus = async (req, res) => {
  const nd = await timTheoId(req.params.id);
  if (nd.id === req.user.id) throw new LoiNghiepVu(400, 'Bạn không thể tự khóa tài khoản của chính mình');

  nd.trangThai = nd.trangThai === 'HoatDong' ? 'TamKhoa' : 'HoatDong';
  await nd.save();
  res.json({
    message: `Đã ${nd.trangThai === 'HoatDong' ? 'Mở khóa' : 'Khóa'} tài khoản thành công`,
    trangThai: nd.trangThai,
  });
};

// F1.5 · DELETE /api/auth/users/:id — ADMIN. Chỉ xoá được tài khoản CHƯA có chứng từ nào
export const deleteUser = async (req, res) => {
  const nd = await timTheoId(req.params.id);
  if (nd.id === req.user.id) throw new LoiNghiepVu(400, 'Không thể tự xóa tài khoản của chính mình');

  try {
    await nd.destroy();
  } catch (err) {
    // 9 khoá ngoại (người lập, người duyệt, người thực hiện thẻ kho…) trỏ tới NguoiDung — CSDL tự chặn, không cần đếm từng bảng
    if (err.name === 'SequelizeForeignKeyConstraintError') {
      throw new LoiNghiepVu(400, 'Tài khoản đã có chứng từ — hãy khoá thay vì xoá');
    }
    throw err;
  }
  res.json({ message: 'Đã xóa tài khoản vĩnh viễn' });
};

// F1.2 · PUT /api/auth/profile — chính mình (id lấy từ token, không lấy từ body)
export const updateMyProfile = async (req, res) => {
  const nd = await timTheoId(req.user.id);
  nd.hoTen = req.body.hoTen;
  await nd.save();
  res.json(thongTinCongKhai(nd));
};

// F1.2 · PUT /api/auth/doi-mat-khau — chính mình
export const changeMyPassword = async (req, res) => {
  const { matKhauCu, matKhauMoi } = req.body;
  if (!matKhauCu || !matKhauMoi) throw new LoiNghiepVu(400, 'Vui lòng nhập mật khẩu cũ và mật khẩu mới');
  if (typeof matKhauMoi !== 'string' || matKhauMoi.length < 6) throw new LoiNghiepVu(400, 'Mật khẩu mới phải có ít nhất 6 ký tự');

  const nd = await NguoiDung.unscoped().findByPk(req.user.id);
  if (!(await nd.khopMatKhau(String(matKhauCu)))) throw new LoiNghiepVu(400, 'Mật khẩu cũ không đúng');

  nd.set('matKhau', await NguoiDung.bamMatKhau(matKhauMoi));
  await nd.save();
  res.json({ message: 'Đổi mật khẩu thành công' });
};
