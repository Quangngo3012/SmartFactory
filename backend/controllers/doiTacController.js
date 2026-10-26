import DoiTac from '../models/DoiTac.js';

// @desc    Lấy danh sách đối tác
// @route   GET /api/doitac
// @access  Private (Admin, ThuKho, QuanDoc)
export const getDoiTacList = async (req, res) => {
  try {
    const doitac = await DoiTac.find({}).sort({ createdAt: -1 });
    res.json(doitac);
  } catch (error) {
    res.status(500).json({ message: 'Lỗi khi tải danh sách đối tác', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Thêm đối tác mới
// @route   POST /api/doitac
// @access  Private 
export const createDoiTac = async (req, res) => {
  try {
    const { maDoiTac, tenDoiTac, loaiDoiTac, soDienThoai, diaChi, email, ghiChu } = req.body;
    
    const doiTacExists = await DoiTac.findOne({ maDoiTac });
    if (doiTacExists) {
      return res.status(400).json({ message: 'Mã đối tác đã tồn tại' });
    }

    const doitac = await DoiTac.create({
      maDoiTac, tenDoiTac, loaiDoiTac, soDienThoai, diaChi, email, ghiChu
    });

    res.status(201).json(doitac);
  } catch (error) {
    res.status(400).json({ message: 'Không thể tạo đối tác', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Cập nhật đối tác
// @route   PUT /api/doitac/:id
// @access  Private
export const updateDoiTac = async (req, res) => {
  try {
    const doitac = await DoiTac.findById(req.params.id);
    if (!doitac) {
      return res.status(404).json({ message: 'Không tìm thấy đối tác' });
    }

    const { maDoiTac, tenDoiTac, loaiDoiTac, soDienThoai, diaChi, email, ghiChu, trangThai } = req.body;
    
    if (maDoiTac && maDoiTac !== doitac.maDoiTac) {
       const doiTacExists = await DoiTac.findOne({ maDoiTac });
       if (doiTacExists) return res.status(400).json({ message: 'Mã đối tác đã tồn tại' });
    }

    doitac.maDoiTac = maDoiTac || doitac.maDoiTac;
    doitac.tenDoiTac = tenDoiTac || doitac.tenDoiTac;
    doitac.loaiDoiTac = loaiDoiTac || doitac.loaiDoiTac;
    doitac.soDienThoai = soDienThoai !== undefined ? soDienThoai : doitac.soDienThoai;
    doitac.diaChi = diaChi !== undefined ? diaChi : doitac.diaChi;
    doitac.email = email !== undefined ? email : doitac.email;
    doitac.ghiChu = ghiChu !== undefined ? ghiChu : doitac.ghiChu;
    doitac.trangThai = trangThai !== undefined ? trangThai : doitac.trangThai;

    const updatedDoiTac = await doitac.save();
    res.json(updatedDoiTac);
  } catch (error) {
    res.status(400).json({ message: 'Không thể cập nhật đối tác', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Xóa đối tác
// @route   DELETE /api/doitac/:id
// @access  Private
export const deleteDoiTac = async (req, res) => {
  try {
    const doitac = await DoiTac.findById(req.params.id);
    if (!doitac) {
      return res.status(404).json({ message: 'Không tìm thấy đối tác' });
    }

    // Tạm thời cho phép xóa trực tiếp. Nếu có ràng buộc KHSX/Kho, chỉ nên đổi trangThai=false
    await DoiTac.findByIdAndDelete(req.params.id);
    res.json({ message: 'Đã xóa đối tác' });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi khi xóa đối tác', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};
