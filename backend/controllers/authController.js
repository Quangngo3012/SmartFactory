import NguoiDung from '../models/NguoiDung.js';
import jwt from 'jsonwebtoken';
import logger from '../utils/logger.js';

// Hàm tạo JWT
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: '30d',
  });
};

// @desc    Đăng nhập người dùng
// @route   POST /api/auth/login
// @access  Public
export const loginUser = async (req, res) => {
  try {
    const { email, matKhau } = req.body;

    const user = await NguoiDung.findOne({ email });

    if (user && (await user.matchPassword(matKhau))) {
      if (user.trangThai === 'TamKhoa') {
        return res.status(401).json({ message: 'Tài khoản của bạn đã bị khóa' });
      }

      res.json({
        _id: user._id,
        maNhanVien: user.maNhanVien,
        hoTen: user.hoTen,
        email: user.email,
        vaiTro: user.vaiTro,
        token: generateToken(user._id),
      });
    } else {
      res.status(401).json({ message: 'Email hoặc mật khẩu không hợp lệ' });
    }
  } catch (error) {
    logger.error('loginUser failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi server', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Tạo tài khoản mới (Chỉ Admin)
// @route   POST /api/auth/register
// @access  Private/Admin
export const registerUser = async (req, res) => {
  try {
    const { hoTen, email, matKhau, vaiTro } = req.body;

    const userExists = await NguoiDung.findOne({ email });

    if (userExists) {
      return res.status(400).json({ message: 'Email đã tồn tại' });
    }

    // Tự động sinh mã nhân viên (Tìm số nhỏ nhất còn trống)
    const allUsers = await NguoiDung.find({}, 'maNhanVien');
    const existingIds = allUsers.map(u => {
      const match = u.maNhanVien.match(/\d+/);
      return match ? parseInt(match[0], 10) : 0;
    }).sort((a, b) => a - b);

    let nextId = 1;
    for (const id of existingIds) {
      if (id === nextId) {
        nextId++;
      }
    }
    const generatedMaNhanVien = `NV${nextId.toString().padStart(3, '0')}`;

    const user = await NguoiDung.create({
      maNhanVien: generatedMaNhanVien,
      hoTen,
      email,
      matKhau,
      vaiTro,
    });

    if (user) {
      res.status(201).json({
        _id: user._id,
        maNhanVien: user.maNhanVien,
        hoTen: user.hoTen,
        email: user.email,
        vaiTro: user.vaiTro,
      });
    } else {
      res.status(400).json({ message: 'Dữ liệu không hợp lệ' });
    }
  } catch (error) {
    logger.error('registerUser failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi server', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Cập nhật hồ sơ cá nhân (họ tên) của người dùng đang đăng nhập
// @route   PUT /api/auth/profile
// @access  Private
export const updateMyProfile = async (req, res) => {
  try {
    const { hoTen } = req.body;
    const user = await NguoiDung.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'Không tìm thấy người dùng' });

    if (hoTen !== undefined && hoTen.trim()) user.hoTen = hoTen.trim();
    const updated = await user.save();

    res.json({
      _id: updated._id,
      maNhanVien: updated.maNhanVien,
      hoTen: updated.hoTen,
      email: updated.email,
      vaiTro: updated.vaiTro,
    });
  } catch (error) {
    logger.error('updateMyProfile failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi khi cập nhật hồ sơ', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Đổi mật khẩu của người dùng đang đăng nhập
// @route   PUT /api/auth/doi-mat-khau
// @access  Private
export const changeMyPassword = async (req, res) => {
  try {
    const { matKhauCu, matKhauMoi } = req.body;

    if (!matKhauCu || !matKhauMoi) {
      return res.status(400).json({ message: 'Vui lòng nhập mật khẩu cũ và mật khẩu mới' });
    }
    if (matKhauMoi.length < 6) {
      return res.status(400).json({ message: 'Mật khẩu mới phải có ít nhất 6 ký tự' });
    }

    const user = await NguoiDung.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'Không tìm thấy người dùng' });

    const khop = await user.matchPassword(matKhauCu);
    if (!khop) return res.status(400).json({ message: 'Mật khẩu cũ không đúng' });

    user.matKhau = matKhauMoi; // pre-save hook sẽ tự hash
    await user.save();

    res.json({ message: 'Đổi mật khẩu thành công' });
  } catch (error) {
    logger.error('changeMyPassword failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi khi đổi mật khẩu', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Lấy danh sách người dùng
// @route   GET /api/auth/users
// @access  Private/Admin
export const getUsers = async (req, res) => {
  try {
    const users = await NguoiDung.find({}).select('-matKhau').sort({ maNhanVien: 1 });
    res.json(users);
  } catch (error) {
    logger.error('getUsers failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi server', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Xoá tài khoản
// @route   DELETE /api/auth/users/:id
// @access  Private/Admin
export const deleteUser = async (req, res) => {
  try {
    const user = await NguoiDung.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    }
    // Không cho phép admin tự xóa chính mình
    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'Không thể tự xóa tài khoản của chính mình' });
    }
    await NguoiDung.deleteOne({ _id: req.params.id });
    res.json({ message: 'Đã xóa tài khoản vĩnh viễn' });
  } catch (error) {
    logger.error('deleteUser failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi server', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Khóa / Mở khóa tài khoản
// @route   PUT /api/auth/users/:id/status
// @access  Private/Admin
export const toggleUserStatus = async (req, res) => {
  try {
    const user = await NguoiDung.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    }

    // Kiểm tra req.user tồn tại trước khi so sánh
    if (!req.user) {
      return res.status(401).json({ message: 'Phiên đăng nhập không hợp lệ' });
    }

    // Không cho phép admin tự khóa chính mình
    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'Bạn không thể tự khóa tài khoản của chính mình' });
    }
    
    const newStatus = user.trangThai === 'HoatDong' ? 'TamKhoa' : 'HoatDong';
    
    // Sử dụng updateOne để bỏ qua hoàn toàn các middleware save() phức tạp
    await NguoiDung.updateOne(
      { _id: req.params.id },
      { $set: { trangThai: newStatus } }
    );
    
    res.json({ 
      message: `Đã ${newStatus === 'HoatDong' ? 'Mở khóa' : 'Khóa'} tài khoản thành công`,
      trangThai: newStatus
    });
  } catch (error) {
    logger.error('toggleUserStatus failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi server khi đổi trạng thái', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};
