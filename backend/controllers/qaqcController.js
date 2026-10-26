import mongoose from 'mongoose';
import KiemTraChatLuong from '../models/KiemTraChatLuong.js';
import LenhSanXuat from '../models/LenhSanXuat.js';
import PhieuDeNghi from '../models/PhieuDeNghi.js';
import logger from '../utils/logger.js';
import { dongBoKetQuaQC } from '../utils/dongBoQC.js';
import { DA_KET_LUAN, kiemTraPhieuQCHangTraLai, ghiKhoKetLuanQC } from '../utils/hangTraLai.js';

// Chuẩn hoá & kiểm tra từng dòng kiểm tra.
// Tổng phải khớp số kiểm tra: đạt + sửa lại + huỷ (+ trả NCC với hàng trả lại).
// ketQua = CHO_KIEM_TRA nghia la phieu moi lap, CHUA ket luan -> chua rang buoc tong.
const loiNghiepVu = (msg) => {
  const e = new Error(msg);
  e.loiNghiepVu = true;
  return e;
};

const chuanHoaDongKiemTra = (danhSach, ketQua, { loaiKiemDinh, hinhThucKiem } = {}) =>
  (danhSach || []).map((dong, i) => {
    const kiemTra = Number(dong.soLuongKiemTra) || 0;
    const dat = Number(dong.soLuongDat) || 0;
    const suaLai = Number(dong.soLuongSuaLai) || 0;
    // Tương thích ngược: phiếu cũ chỉ có soLuongLoi, chưa tách sửa lại / huỷ
    const huy = dong.soLuongHuy !== undefined
      ? Number(dong.soLuongHuy) || 0
      : Math.max(0, (Number(dong.soLuongLoi) || 0) - suaLai);
    const traNCC = Number(dong.soLuongTraNCC) || 0;

    if (traNCC > 0 && loaiKiemDinh !== 'HANG_TRA_LAI') {
      throw loiNghiepVu(`Dòng ${i + 1}: chỉ phiếu xử lý hàng trả lại mới ghi được trả nhà cung cấp`);
    }

    // Kiểm xác suất: số kiểm là cỡ mẫu, phải ghi cỡ lô. Kiểm toàn bộ: lô = số kiểm.
    let lo = Number(dong.soLuongLo) || 0;
    if (hinhThucKiem === 'XAC_SUAT') {
      if (lo < kiemTra) {
        throw loiNghiepVu(`Dòng ${i + 1}: cỡ lô (${lo}) phải lớn hơn hoặc bằng số mẫu kiểm (${kiemTra})`);
      }
    } else {
      lo = kiemTra;
    }

    if (DA_KET_LUAN.includes(ketQua) && dat + suaLai + huy + traNCC !== kiemTra) {
      throw loiNghiepVu(
        `Dòng ${i + 1}: đạt (${dat}) + sửa lại (${suaLai}) + huỷ (${huy})` +
        (loaiKiemDinh === 'HANG_TRA_LAI' ? ` + trả NCC (${traNCC})` : '') +
        ` phải bằng số kiểm tra (${kiemTra})`
      );
    }

    return {
      ...dong,
      soLuongLo: lo,
      soLuongKiemTra: kiemTra,
      soLuongDat: dat,
      soLuongSuaLai: suaLai,
      soLuongHuy: huy,
      soLuongTraNCC: traNCC,
      soLuongLoi: suaLai + huy + traNCC,
    };
  });

const POPULATE_QAQC = [
  { path: 'nguoiKiem', select: 'hoTen' },
  { path: 'lenhSanXuat', select: 'maLenh toSanXuat trangThai' },
  { path: 'phieuDeNghi', select: 'maPhieu loaiPhieu boPhan trangThai' },
  { path: 'nhaCungCap', select: 'maDoiTac tenDoiTac' },
  { path: 'phieuKhoSinhRa', select: 'maPhieu loaiPhieu' },
  { path: 'danhSachKiemTra.hangHoa', select: 'maHangHoa tenHangHoa donViTinh' },
];

// Phiếu HANG_TRA_LAI: kiểm hạn mức + (nếu đã kết luận) sinh phiếu kho, tất cả trong MỘT transaction.
// Không dùng session.withTransaction vì callback đổi trạng thái daGhiKho — retry sẽ bỏ qua bước ghi kho.
const luuPhieuHangTraLai = async (phieu, userId) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    if (!phieu.isNew) {
      const daGhi = await KiemTraChatLuong.exists({ _id: phieu._id, daGhiKho: true }).session(session);
      if (daGhi) throw loiNghiepVu('Phiếu đã ghi kho — không sửa được nữa');
    }

    const { phieuTL, ncc } = await kiemTraPhieuQCHangTraLai({ session, phieuQC: phieu });

    if (DA_KET_LUAN.includes(phieu.ketQua)) {
      phieu.phieuKhoSinhRa = await ghiKhoKetLuanQC({ session, phieuQC: phieu, phieuTL, ncc, userId });
      phieu.daGhiKho = true;
    }

    const saved = await phieu.save({ session });
    await session.commitTransaction();
    return saved;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

// @desc    Lấy danh sách các phiếu kiểm định (có pagination + filter)
// @route   GET /api/qaqc
// @access  Private (QA_QC, Admin)
export const getDanhSachKiemDinh = async (req, res) => {
  try {
    const filter = {};
    if (req.query.loaiKiemDinh) filter.loaiKiemDinh = req.query.loaiKiemDinh;
    if (req.query.ketQua) filter.ketQua = req.query.ketQua;
    if (req.query.fromDate || req.query.toDate) {
      filter.createdAt = {};
      if (req.query.fromDate) { const d = new Date(req.query.fromDate); d.setHours(0,0,0,0); filter.createdAt.$gte = d; }
      if (req.query.toDate)   { const d = new Date(req.query.toDate);   d.setHours(23,59,59,999); filter.createdAt.$lte = d; }
    }

    if (req.query.page) {
      const page  = Math.max(1, Number(req.query.page));
      const limit = Math.min(100, Number(req.query.limit) || 15);
      const total = await KiemTraChatLuong.countDocuments(filter);
      const data  = await KiemTraChatLuong.find(filter)
        .populate(POPULATE_QAQC)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit);
      return res.json({ data, total, page, pages: Math.ceil(total / limit) });
    }

    const list = await KiemTraChatLuong.find(filter)
      .populate(POPULATE_QAQC)
      .sort({ createdAt: -1 });
    res.json(list);
  } catch (error) {
    logger.error('getDanhSachKiemDinh failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi khi lấy danh sách kiểm định', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Tạo mới phiếu kiểm định chất lượng
// @route   POST /api/qaqc
// @access  Private (QA_QC, Admin)
export const createPhieuKiemDinh = async (req, res) => {
  try {
    const { loaiKiemDinh, phieuThamChieu, danhSachKiemTra, ketQua, ghiChu, lenhSanXuat, phieuDeNghi, nhaCungCap } = req.body;
    // Hàng trả lại phải quyết định từng cái → luôn kiểm toàn bộ
    const hinhThucKiem = loaiKiemDinh !== 'HANG_TRA_LAI' && req.body.hinhThucKiem === 'XAC_SUAT' ? 'XAC_SUAT' : 'TOAN_BO';

    if (!danhSachKiemTra || danhSachKiemTra.length === 0) {
      return res.status(400).json({ message: 'Danh sách hàng hóa kiểm tra không được để trống' });
    }

    if (lenhSanXuat) {
      const lenh = await LenhSanXuat.findById(lenhSanXuat);
      if (!lenh) return res.status(400).json({ message: 'Không tìm thấy lệnh sản xuất được tham chiếu' });
      if (loaiKiemDinh !== 'DAU_RA') {
        return res.status(400).json({ message: 'Chỉ phiếu kiểm ĐẦU RA mới gắn được với lệnh sản xuất' });
      }
    }

    if (loaiKiemDinh === 'XUAT_KHO') {
      if (!phieuDeNghi) return res.status(400).json({ message: 'Phiếu kiểm hàng xuất kho phải chọn phiếu Xuất NVL' });
      const pdn = await PhieuDeNghi.findById(phieuDeNghi);
      if (!pdn || pdn.loaiPhieu !== 'XUAT_NVL') {
        return res.status(400).json({ message: 'Phiếu được kiểm phải là phiếu Xuất NVL' });
      }
      if (!['DA_DUYET', 'HOAN_THANH'].includes(pdn.trangThai)) {
        return res.status(400).json({ message: `Phiếu ${pdn.maPhieu} chưa được duyệt xuất` });
      }
    }

    const dongDaChuanHoa = chuanHoaDongKiemTra(danhSachKiemTra, ketQua, { loaiKiemDinh, hinhThucKiem });

    // Sinh mã tự động: QC-001
    const count = await KiemTraChatLuong.countDocuments();
    const maKiemTra = `QC-${String(count + 1).padStart(3, '0')}`;

    const duLieu = {
      maKiemTra,
      loaiKiemDinh,
      hinhThucKiem,
      nguoiKiem: req.user._id,
      phieuThamChieu,
      lenhSanXuat: lenhSanXuat || null,
      phieuDeNghi: ['XUAT_KHO', 'HANG_TRA_LAI'].includes(loaiKiemDinh) ? phieuDeNghi || null : null,
      nhaCungCap: loaiKiemDinh === 'HANG_TRA_LAI' ? nhaCungCap || null : null,
      danhSachKiemTra: dongDaChuanHoa,
      ketQua,
      ghiChu
    };

    if (loaiKiemDinh === 'HANG_TRA_LAI') {
      const phieu = await luuPhieuHangTraLai(new KiemTraChatLuong(duLieu), req.user._id);
      return res.status(201).json(phieu);
    }

    const phieu = await KiemTraChatLuong.create(duLieu);

    // Kết quả QC quyết định lệnh sản xuất có được đóng hay không
    if (phieu.lenhSanXuat) await dongBoKetQuaQC(phieu.lenhSanXuat);

    res.status(201).json(phieu);
  } catch (error) {
    if (error.loiNghiepVu) return res.status(400).json({ message: error.message });
    logger.error('createPhieuKiemDinh failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi khi tạo phiếu kiểm định', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Cập nhật kết quả phiếu kiểm định
// @route   PUT /api/qaqc/:id
// @access  Private (QA_QC, Admin)
export const updatePhieuKiemDinh = async (req, res) => {
  try {
    const { danhSachKiemTra, ketQua, ghiChu, nhaCungCap } = req.body;

    const phieu = await KiemTraChatLuong.findById(req.params.id);
    if (!phieu) {
      return res.status(404).json({ message: 'Không tìm thấy phiếu kiểm định' });
    }

    // Kết luận đã sinh phiếu kho thì khoá — sửa số sẽ lệch với kho
    const doiSoLieu = danhSachKiemTra || (ketQua && ketQua !== phieu.ketQua) || nhaCungCap !== undefined;
    if (phieu.daGhiKho && doiSoLieu) {
      return res.status(400).json({
        message: 'Phiếu đã ghi kho (đã sinh phiếu nhập/xuất) — chỉ sửa được ghi chú. Sai sót thì lập phiếu kho điều chỉnh.'
      });
    }

    const tuyChon = { loaiKiemDinh: phieu.loaiKiemDinh, hinhThucKiem: phieu.hinhThucKiem };
    if (danhSachKiemTra) {
      phieu.danhSachKiemTra = chuanHoaDongKiemTra(danhSachKiemTra, ketQua || phieu.ketQua, tuyChon);
    } else if (phieu.loaiKiemDinh === 'HANG_TRA_LAI' && ketQua) {
      // Chuyển sang kết luận mà không gửi lại dòng → vẫn phải kiểm tổng từng dòng trước khi ghi kho
      chuanHoaDongKiemTra(phieu.danhSachKiemTra.map((d) => d.toObject()), ketQua, tuyChon);
    }
    phieu.ketQua = ketQua || phieu.ketQua;
    phieu.ghiChu = ghiChu || phieu.ghiChu;

    if (phieu.loaiKiemDinh === 'HANG_TRA_LAI') {
      if (nhaCungCap !== undefined) phieu.nhaCungCap = nhaCungCap || null;
      const saved = await luuPhieuHangTraLai(phieu, req.user._id);
      return res.json(saved);
    }

    const updatedPhieu = await phieu.save();

    if (phieu.lenhSanXuat) await dongBoKetQuaQC(phieu.lenhSanXuat);

    res.json(updatedPhieu);
  } catch (error) {
    if (error.loiNghiepVu) return res.status(400).json({ message: error.message });
    logger.error('updatePhieuKiemDinh failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi khi cập nhật phiếu kiểm định', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};
