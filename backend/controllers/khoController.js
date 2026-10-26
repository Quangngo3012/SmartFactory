import Kho from '../models/Kho.js';
import logger from '../utils/logger.js';

// @desc    Lấy danh sách kho
// @route   GET /api/kho
// @access  Private
export const getKhoList = async (req, res) => {
  try {
    const data = await Kho.find({}).sort({ createdAt: 1 });
    res.json(data);
  } catch (error) {
    logger.error('getKhoList failed', { message: error.message });
    res.status(500).json({ message: 'Lỗi khi tải danh sách kho', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Tạo kho mới
// @route   POST /api/kho
// @access  Private/Admin
export const createKho = async (req, res) => {
  try {
    const { maKho, tenKho, diaChi, moTa } = req.body;

    const exists = await Kho.findOne({ maKho: maKho?.toUpperCase() });
    if (exists) return res.status(400).json({ message: 'Mã kho đã tồn tại' });

    const data = await Kho.create({ maKho, tenKho, diaChi, moTa });
    res.status(201).json(data);
  } catch (error) {
    logger.error('createKho failed', { message: error.message });
    res.status(400).json({ message: 'Không thể tạo kho', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Cập nhật kho
// @route   PUT /api/kho/:id
// @access  Private/Admin
export const updateKho = async (req, res) => {
  try {
    const { maKho, tenKho, diaChi, moTa, trangThai } = req.body;
    const data = await Kho.findById(req.params.id);
    if (!data) return res.status(404).json({ message: 'Không tìm thấy kho' });

    if (maKho && maKho.toUpperCase() !== data.maKho) {
      const exists = await Kho.findOne({ maKho: maKho.toUpperCase() });
      if (exists) return res.status(400).json({ message: 'Mã kho đã tồn tại' });
      data.maKho = maKho;
    }
    data.tenKho = tenKho || data.tenKho;
    data.diaChi = diaChi !== undefined ? diaChi : data.diaChi;
    data.moTa = moTa !== undefined ? moTa : data.moTa;
    data.trangThai = trangThai !== undefined ? trangThai : data.trangThai;

    const updated = await data.save();
    res.json(updated);
  } catch (error) {
    logger.error('updateKho failed', { message: error.message });
    res.status(400).json({ message: 'Lỗi cập nhật kho', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Xóa kho
// @route   DELETE /api/kho/:id
// @access  Private/Admin
export const deleteKho = async (req, res) => {
  try {
    const data = await Kho.findById(req.params.id);
    if (!data) return res.status(404).json({ message: 'Không tìm thấy kho' });

    await Kho.findByIdAndDelete(req.params.id);
    res.json({ message: 'Đã xóa kho' });
  } catch (error) {
    logger.error('deleteKho failed', { message: error.message });
    res.status(500).json({ message: 'Lỗi xóa kho', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};
