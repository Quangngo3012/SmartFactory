import LenhSanXuat from '../models/LenhSanXuat.js';
import KeHoachSanXuat from '../models/KeHoachSanXuat.js';
import logger from '../utils/logger.js';

const POPULATE_LENH = [
  { path: 'danhSachSanPham.sanPham', select: 'maHangHoa tenHangHoa donViTinh loaiHangHoa' },
  { path: 'nguoiPhatLenh', select: 'hoTen' },
  { path: 'keHoach', select: 'maKeHoach' },
];

// GET /api/lenhsx
export const getDanhSachLenh = async (req, res) => {
  try {
    const filter = {};
    if (req.query.trangThai) filter.trangThai = req.query.trangThai;
    if (req.query.toSanXuat) filter.toSanXuat = req.query.toSanXuat;

    const list = await LenhSanXuat.find(filter)
      .populate(POPULATE_LENH)
      .sort({ createdAt: -1 });
    res.json(list);
  } catch (error) {
    logger.error('getDanhSachLenh failed', { message: error.message });
    res.status(500).json({ message: 'Lỗi khi lấy danh sách lệnh', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// GET /api/lenhsx/:id
export const getChiTietLenh = async (req, res) => {
  try {
    const lenh = await LenhSanXuat.findById(req.params.id).populate(POPULATE_LENH);
    if (!lenh) return res.status(404).json({ message: 'Không tìm thấy lệnh sản xuất' });
    res.json(lenh);
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// POST /api/lenhsx
export const taoLenh = async (req, res) => {
  try {
    const { keHoachId, toSanXuat, ngayYeuCau, danhSachSanPham, ghiChu } = req.body;

    if (!danhSachSanPham?.length) {
      return res.status(400).json({ message: 'Cần có ít nhất một sản phẩm' });
    }

    const count = await LenhSanXuat.countDocuments();
    const maLenh = `LS-${String(count + 1).padStart(4, '0')}`;

    const lenh = await LenhSanXuat.create({
      maLenh,
      keHoach: keHoachId || null,
      toSanXuat,
      ngayYeuCau: ngayYeuCau || undefined,
      danhSachSanPham,
      nguoiPhatLenh: req.user._id,
      ghiChu: ghiChu || '',
    });

    // Đánh dấu KHSX → DA_PHAT_LENH nếu có
    if (keHoachId) {
      await KeHoachSanXuat.findByIdAndUpdate(keHoachId, { trangThai: 'HOAN_THANH' });
    }

    const populated = await LenhSanXuat.findById(lenh._id).populate(POPULATE_LENH);
    res.status(201).json(populated);
  } catch (error) {
    logger.error('taoLenh failed', { message: error.message });
    res.status(500).json({ message: 'Lỗi khi tạo lệnh sản xuất', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// PATCH /api/lenhsx/:id/tiendo — cập nhật số lượng đã làm
export const capNhatTienDo = async (req, res) => {
  try {
    const { capNhat } = req.body; // [{ sanPhamId, soLuongDaLam }]
    if (!Array.isArray(capNhat) || !capNhat.length) {
      return res.status(400).json({ message: 'Dữ liệu cập nhật không hợp lệ' });
    }

    const lenh = await LenhSanXuat.findById(req.params.id);
    if (!lenh) return res.status(404).json({ message: 'Không tìm thấy lệnh' });
    if (lenh.trangThai === 'HOAN_THANH' || lenh.trangThai === 'DA_HUY') {
      return res.status(400).json({ message: 'Không thể cập nhật lệnh đã hoàn thành hoặc bị hủy' });
    }

    const updateMap = new Map(capNhat.map(c => [String(c.sanPhamId), Number(c.soLuongDaLam)]));

    lenh.danhSachSanPham = lenh.danhSachSanPham.map(item => {
      const newVal = updateMap.get(String(item.sanPham));
      if (newVal !== undefined) {
        item.soLuongDaLam = Math.min(newVal, item.soLuongYeuCau);
      }
      return item;
    });

    // Tự động chuyển trạng thái.
    // ⚠️ Làm đủ số KHÔNG có nghĩa là xong: phải qua QC mới đóng được lệnh.
    // Tổ SX báo đủ → CHO_QC. Chỉ dongBoKetQuaQC() mới đặt được HOAN_THANH.
    const allDone = lenh.danhSachSanPham.every(i => i.soLuongDaLam >= i.soLuongYeuCau);
    const anyProgress = lenh.danhSachSanPham.some(i => i.soLuongDaLam > 0);

    if (allDone) lenh.trangThai = 'CHO_QC';
    else if (anyProgress) lenh.trangThai = 'DANG_THUC_HIEN';

    await lenh.save();
    const populated = await LenhSanXuat.findById(lenh._id).populate(POPULATE_LENH);
    res.json(populated);
  } catch (error) {
    logger.error('capNhatTienDo failed', { message: error.message });
    res.status(500).json({ message: 'Lỗi khi cập nhật tiến độ', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// PATCH /api/lenhsx/:id/trangthai
export const capNhatTrangThai = async (req, res) => {
  try {
    const { trangThai } = req.body;
    const allowed = ['CHUA_THUC_HIEN', 'DANG_THUC_HIEN', 'CHO_QC', 'HOAN_THANH', 'DA_HUY'];

    // Không cho đặt tay HOAN_THANH khi QC chưa kết luận hết — nếu không thì
    // vòng kiểm soát chất lượng bị vô hiệu bằng đúng một cú bấm nút.
    if (trangThai === 'HOAN_THANH') {
      const lenhHienTai = await LenhSanXuat.findById(req.params.id);
      if (lenhHienTai && lenhHienTai.trangThai !== 'DA_HUY') {
        const chuaChot = lenhHienTai.danhSachSanPham.filter(
          (sp) => (sp.soLuongDat || 0) + (sp.soLuongHuy || 0) < sp.soLuongDaLam
        );
        if (chuaChot.length > 0) {
          return res.status(400).json({
            message: 'Chưa thể hoàn thành: còn hàng chưa có kết luận QC. Hãy nhập phiếu kiểm định đầu ra cho lệnh này.',
          });
        }
      }
    }

    if (!allowed.includes(trangThai)) {
      return res.status(400).json({ message: 'Trạng thái không hợp lệ' });
    }

    const lenh = await LenhSanXuat.findByIdAndUpdate(
      req.params.id,
      { trangThai },
      { new: true }
    ).populate(POPULATE_LENH);

    if (!lenh) return res.status(404).json({ message: 'Không tìm thấy lệnh' });
    res.json(lenh);
  } catch (error) {
    res.status(500).json({ message: 'Lỗi khi cập nhật trạng thái', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// DELETE /api/lenhsx/:id (Admin only)
export const xoaLenh = async (req, res) => {
  try {
    const lenh = await LenhSanXuat.findById(req.params.id);
    if (!lenh) return res.status(404).json({ message: 'Không tìm thấy lệnh' });
    if (!['CHUA_THUC_HIEN', 'DA_HUY'].includes(lenh.trangThai)) {
      return res.status(400).json({ message: 'Chỉ xóa được lệnh chưa thực hiện hoặc đã hủy' });
    }
    await LenhSanXuat.deleteOne({ _id: req.params.id });
    res.json({ message: 'Đã xóa lệnh sản xuất' });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi khi xóa lệnh', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};
