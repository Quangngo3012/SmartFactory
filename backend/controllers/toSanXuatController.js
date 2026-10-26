import ToSanXuat from '../models/ToSanXuat.js';

export const getToSanXuatList = async (req, res) => {
  try {
    const data = await ToSanXuat.find({}).sort({ createdAt: 1 });
    res.json(data);
  } catch (error) {
    res.status(500).json({ message: 'Lỗi khi tải danh sách tổ sản xuất', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const createToSanXuat = async (req, res) => {
  try {
    const { maTo, tenTo, moTa } = req.body;
    
    const exists = await ToSanXuat.findOne({ maTo });
    if (exists) return res.status(400).json({ message: 'Mã tổ đã tồn tại' });

    const data = await ToSanXuat.create({ maTo, tenTo, moTa });
    res.status(201).json(data);
  } catch (error) {
    res.status(400).json({ message: 'Không thể tạo tổ sản xuất', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const updateToSanXuat = async (req, res) => {
  try {
    const { maTo, tenTo, moTa, trangThai } = req.body;
    const data = await ToSanXuat.findById(req.params.id);
    
    if (!data) return res.status(404).json({ message: 'Không tìm thấy' });

    if (maTo && maTo !== data.maTo) {
       const exists = await ToSanXuat.findOne({ maTo });
       if (exists) return res.status(400).json({ message: 'Mã tổ đã tồn tại' });
    }

    data.maTo = maTo || data.maTo;
    data.tenTo = tenTo || data.tenTo;
    data.moTa = moTa !== undefined ? moTa : data.moTa;
    data.trangThai = trangThai !== undefined ? trangThai : data.trangThai;

    const updated = await data.save();
    res.json(updated);
  } catch (error) {
    res.status(400).json({ message: 'Lỗi cập nhật', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const deleteToSanXuat = async (req, res) => {
  try {
    const data = await ToSanXuat.findById(req.params.id);
    if (!data) return res.status(404).json({ message: 'Không tìm thấy' });

    await ToSanXuat.findByIdAndDelete(req.params.id);
    res.json({ message: 'Đã xóa tổ sản xuất' });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi xóa tổ', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};
