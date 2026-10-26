import mongoose from 'mongoose';
import CauHinhHeThong from '../models/CauHinhHeThong.js';
import NguoiDung from '../models/NguoiDung.js';
import HangHoa from '../models/HangHoa.js';
import Kho from '../models/Kho.js';
import logger from '../utils/logger.js';

// @desc    Lấy cấu hình hệ thống (thông tin công ty)
// @route   GET /api/cauhinh
// @access  Private
export const getCauHinh = async (req, res) => {
  try {
    const cauHinh = await CauHinhHeThong.layCauHinh();
    res.json(cauHinh);
  } catch (error) {
    logger.error('getCauHinh failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi khi lấy cấu hình hệ thống', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Cập nhật cấu hình hệ thống (thông tin công ty)
// @route   PUT /api/cauhinh
// @access  Private/Admin
export const updateCauHinh = async (req, res) => {
  try {
    const { tenCongTy, maSoThue, diaChi, soDienThoai, email, website, logo } = req.body;
    const cauHinh = await CauHinhHeThong.layCauHinh();

    if (tenCongTy !== undefined)   cauHinh.tenCongTy = tenCongTy;
    if (maSoThue !== undefined)    cauHinh.maSoThue = maSoThue;
    if (diaChi !== undefined)      cauHinh.diaChi = diaChi;
    if (soDienThoai !== undefined) cauHinh.soDienThoai = soDienThoai;
    if (email !== undefined)       cauHinh.email = email;
    if (website !== undefined)     cauHinh.website = website;
    if (logo !== undefined)        cauHinh.logo = logo;
    cauHinh.nguoiCapNhat = req.user?._id;

    const updated = await cauHinh.save();
    res.json(updated);
  } catch (error) {
    logger.error('updateCauHinh failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi khi cập nhật cấu hình', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Thông tin tổng quan hệ thống (phiên bản, DB, số liệu)
// @route   GET /api/cauhinh/system-info
// @access  Private/Admin
export const getSystemInfo = async (req, res) => {
  try {
    const dbStateMap = { 0: 'Đã ngắt', 1: 'Đang kết nối', 2: 'Đang kết nối...', 3: 'Đang ngắt' };
    const conn = mongoose.connection;

    const [soNguoiDung, soHangHoa, soKho] = await Promise.all([
      NguoiDung.countDocuments(),
      HangHoa.countDocuments(),
      Kho.countDocuments(),
    ]);

    res.json({
      appVersion: '1.0.0',
      nodeVersion: process.version,
      moiTruong: process.env.NODE_ENV || 'development',
      uptimeGiay: Math.floor(process.uptime()),
      database: {
        trangThai: dbStateMap[conn.readyState] || 'Không rõ',
        tenDB: conn.name || '-',
        host: conn.host || '-',
      },
      soLieu: { soNguoiDung, soHangHoa, soKho },
      thoiGianServer: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('getSystemInfo failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi khi lấy thông tin hệ thống', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};
