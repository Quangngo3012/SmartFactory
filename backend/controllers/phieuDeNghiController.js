import mongoose from 'mongoose';
import PhieuDeNghi from '../models/PhieuDeNghi.js';
import PhieuNhapXuat from '../models/PhieuNhapXuat.js';
import TheKho from '../models/TheKho.js';
import KiemTraChatLuong from '../models/KiemTraChatLuong.js';
import logger from '../utils/logger.js';
import { ghiBienDongKho, sinhMaPhieuNX } from '../utils/khoService.js';
import {
  kiemTraLienKetTraLai,
  layDonGiaXuatGoc,
  tinhTheoDoiPhieuXuat,
  tinhTheoDoiPhieuTraLai,
} from '../utils/hangTraLai.js';

const LOAI_PREFIX = {
  XUAT_NVL:          'PDNX',
  XUAT_DIEU_CHUYEN:  'PDDC',
  XUAT_BAN:          'PDXB',
  NHAP_NVL:          'PDNN',
  TRA_LAI_SX:        'PDTL',
};

// Map loại PhieuDeNghi → loại PhieuNhapXuat (để ghi vào sổ kho thực)
const MAP_LOAI_NX = {
  XUAT_NVL:         'XUAT_SAN_XUAT',
  XUAT_DIEU_CHUYEN: 'KHAC',
  XUAT_BAN:         'XUAT_BAN',
  NHAP_NVL:         'NHAP_MUA',
  TRA_LAI_SX:       'NHAP_TRA_LAI',   // vào tồn CÁCH LY, không vào tồn thường (utils/hangTraLai.js)
};

const POPULATE_PDN = [
  { path: 'nguoiTao', select: 'hoTen' },
  { path: 'nguoiDuyet', select: 'hoTen' },
  { path: 'phieuXuatGoc', select: 'maPhieu boPhan' },
  { path: 'phieuTraLai', select: 'maPhieu boPhan' },
];

// GET /api/phieudenghi
export const getDanhSach = async (req, res) => {
  try {
    const filter = {};
    if (req.query.loaiPhieu)  filter.loaiPhieu = req.query.loaiPhieu;
    if (req.query.trangThai)  filter.trangThai = req.query.trangThai;
    if (req.query.keyword) {
      const kw = { $regex: String(req.query.keyword).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
      filter.$or = [{ maPhieu: kw }, { nguoiDeNghi: kw }, { boPhan: kw }];
    }
    if (req.query.fromDate || req.query.toDate) {
      filter.ngay = {};
      if (req.query.fromDate) { const d = new Date(req.query.fromDate); d.setHours(0,0,0,0); filter.ngay.$gte = d; }
      if (req.query.toDate)   { const d = new Date(req.query.toDate); d.setHours(23,59,59,999); filter.ngay.$lte = d; }
    }

    const page  = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Number(req.query.limit) || 20);
    const total = await PhieuDeNghi.countDocuments(filter);
    const data  = await PhieuDeNghi.find(filter)
      .populate(POPULATE_PDN)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.json({ data, total, page, pages: Math.ceil(total / limit) });
  } catch (error) {
    logger.error('getDanhSach PhieuDeNghi: %s', error.message);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// GET /api/phieudenghi/:id
export const getChiTiet = async (req, res) => {
  try {
    const phieu = await PhieuDeNghi.findById(req.params.id).populate(POPULATE_PDN);
    if (!phieu) return res.status(404).json({ message: 'Không tìm thấy phiếu' });
    res.json(phieu);
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// GET /api/phieudenghi/:id/theo-doi
// Truy vết vòng hàng lỗi:
//   XUAT_NVL   → đã xuất / đã trả lại từng mã + phiếu QC kiểm hàng xuất kho + các phiếu trả lại
//   TRA_LAI_SX → đã trả / đã xuất bù / QC đã kết luận / còn chờ QC + phiếu xuất bù + phiếu QC
export const getTheoDoi = async (req, res) => {
  try {
    const phieu = await PhieuDeNghi.findById(req.params.id).populate(POPULATE_PDN);
    if (!phieu) return res.status(404).json({ message: 'Không tìm thấy phiếu' });

    if (phieu.loaiPhieu === 'XUAT_NVL') {
      const td = await tinhTheoDoiPhieuXuat(phieu);
      const phieuQC = await KiemTraChatLuong.find({ phieuDeNghi: phieu._id, loaiKiemDinh: 'XUAT_KHO' })
        .select('maKiemTra hinhThucKiem ketQua danhSachKiemTra createdAt')
        .sort({ createdAt: 1 })
        .lean();
      return res.json({ loaiPhieu: phieu.loaiPhieu, trangThai: phieu.trangThai, ...td, phieuQC });
    }

    if (phieu.loaiPhieu === 'TRA_LAI_SX') {
      const td = await tinhTheoDoiPhieuTraLai(phieu);
      const phieuQC = await KiemTraChatLuong.find({ phieuDeNghi: phieu._id, loaiKiemDinh: 'HANG_TRA_LAI' })
        .select('maKiemTra ketQua danhSachKiemTra daGhiKho phieuKhoSinhRa createdAt')
        .populate('phieuKhoSinhRa', 'maPhieu loaiPhieu')
        .sort({ createdAt: 1 })
        .lean();
      return res.json({ loaiPhieu: phieu.loaiPhieu, trangThai: phieu.trangThai, ...td, phieuQC });
    }

    res.json({ loaiPhieu: phieu.loaiPhieu, trangThai: phieu.trangThai, theoHang: [] });
  } catch (error) {
    logger.error('getTheoDoi PhieuDeNghi: %s', error.message);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// POST /api/phieudenghi
export const taoPhieu = async (req, res) => {
  try {
    const { loaiPhieu, ngay, nguoiDeNghi, boPhan, khoXuat, khoNhap, lyDo,
            phuongTienVC, benChiuPhiVC, maSoThue, soDienThoai,
            danhSachHang, ghiChu, phieuXuatGoc, phieuTraLai } = req.body;

    if (!loaiPhieu) return res.status(400).json({ message: 'Thiếu loại phiếu' });
    if (!danhSachHang || danhSachHang.length === 0)
      return res.status(400).json({ message: 'Danh sách hàng không được để trống' });
    if (loaiPhieu === 'TRA_LAI_SX' && !String(lyDo || '').trim())
      return res.status(400).json({ message: 'Phiếu trả lại phải ghi lý do / mô tả lỗi' });

    const lienKet = await kiemTraLienKetTraLai({ loaiPhieu, phieuXuatGoc, phieuTraLai, danhSachHang });

    const prefix = LOAI_PREFIX[loaiPhieu] || 'PDN';
    const count  = await PhieuDeNghi.countDocuments({ loaiPhieu });
    const maPhieu = `${prefix}-${String(count + 1).padStart(4, '0')}`;

    const phieu = await PhieuDeNghi.create({
      maPhieu, loaiPhieu,
      ngay: ngay ? new Date(ngay) : new Date(),
      nguoiDeNghi, boPhan, khoXuat, khoNhap, lyDo,
      phuongTienVC, benChiuPhiVC, maSoThue, soDienThoai,
      danhSachHang,
      ghiChu,
      phieuXuatGoc: lienKet.phieuXuatGoc,
      phieuTraLai: lienKet.phieuTraLai,
      nguoiTao: req.user._id,
    });

    res.status(201).json(phieu);
  } catch (error) {
    logger.error('taoPhieu PhieuDeNghi: %s', error.message);
    res.status(400).json({ message: error.message });
  }
};

// PUT /api/phieudenghi/:id
// phieuXuatGoc / phieuTraLai KHÔNG sửa được sau khi tạo — muốn đổi thì từ chối và lập phiếu mới
export const capNhatPhieu = async (req, res) => {
  try {
    const phieu = await PhieuDeNghi.findById(req.params.id);
    if (!phieu) return res.status(404).json({ message: 'Không tìm thấy phiếu' });
    if (phieu.trangThai === 'HOAN_THANH')
      return res.status(400).json({ message: 'Không thể sửa phiếu đã hoàn thành' });

    const fields = ['ngay','nguoiDeNghi','boPhan','khoXuat','khoNhap','lyDo',
                    'phuongTienVC','benChiuPhiVC','maSoThue','soDienThoai',
                    'danhSachHang','ghiChu'];
    fields.forEach(f => { if (req.body[f] !== undefined) phieu[f] = req.body[f]; });

    await kiemTraLienKetTraLai({
      loaiPhieu: phieu.loaiPhieu,
      phieuXuatGoc: phieu.phieuXuatGoc,
      phieuTraLai: phieu.phieuTraLai,
      danhSachHang: phieu.danhSachHang,
      boQuaPhieuId: phieu._id,
    });

    await phieu.save();
    res.json(phieu);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// PUT /api/phieudenghi/:id/duyet  — ADMIN / THU_KHO duyệt, điền thucXuat
export const duyetPhieu = async (req, res) => {
  try {
    const phieu = await PhieuDeNghi.findById(req.params.id);
    if (!phieu) return res.status(404).json({ message: 'Không tìm thấy phiếu' });
    if (phieu.trangThai !== 'CHO_DUYET')
      return res.status(400).json({ message: 'Phiếu không ở trạng thái chờ duyệt' });

    // Cập nhật thucXuat từng dòng nếu gửi lên
    if (Array.isArray(req.body.danhSachHang)) {
      req.body.danhSachHang.forEach((row, i) => {
        if (phieu.danhSachHang[i]) {
          phieu.danhSachHang[i].thucXuat = Number(row.thucXuat) || 0;
        }
      });
    }

    // Số thực xuất/nhập không được vượt hạn mức trả lại / xuất bù
    await kiemTraLienKetTraLai({
      loaiPhieu: phieu.loaiPhieu,
      phieuXuatGoc: phieu.phieuXuatGoc,
      phieuTraLai: phieu.phieuTraLai,
      danhSachHang: phieu.danhSachHang,
      boQuaPhieuId: phieu._id,
    });

    phieu.trangThai  = 'DA_DUYET';
    phieu.nguoiDuyet = req.user._id;
    phieu.ngayDuyet  = new Date();
    await phieu.save();

    const populated = await PhieuDeNghi.findById(phieu._id).populate(POPULATE_PDN);
    res.json(populated);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// PUT /api/phieudenghi/:id/hoantat
// Khi hoàn tất: tạo PhieuNhapXuat tương ứng + cập nhật TonKho + ghi TheKho (atomic)
export const hoanTatPhieu = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const phieu = await PhieuDeNghi.findById(req.params.id).session(session);
    if (!phieu) {
      await session.abortTransaction();
      return res.status(404).json({ message: 'Không tìm thấy phiếu' });
    }
    if (phieu.trangThai === 'HOAN_THANH') {
      await session.abortTransaction();
      return res.status(400).json({ message: 'Phiếu đã hoàn tất' });
    }
    if (phieu.trangThai !== 'DA_DUYET') {
      await session.abortTransaction();
      return res.status(400).json({ message: 'Chỉ hoàn tất được phiếu đã duyệt' });
    }

    const loaiNX = MAP_LOAI_NX[phieu.loaiPhieu];
    if (!loaiNX) throw new Error(`Loại phiếu không hỗ trợ: ${phieu.loaiPhieu}`);
    const isNhap = loaiNX.startsWith('NHAP');
    const laTraLai = phieu.loaiPhieu === 'TRA_LAI_SX';

    // Kiểm lại hạn mức NGAY TRONG transaction — từ lúc duyệt tới giờ có thể phiếu khác đã hoàn tất trước
    await kiemTraLienKetTraLai({
      session,
      loaiPhieu: phieu.loaiPhieu,
      phieuXuatGoc: phieu.phieuXuatGoc,
      phieuTraLai: phieu.phieuTraLai,
      danhSachHang: phieu.danhSachHang,
      boQuaPhieuId: phieu._id,
    });

    // Validate từng dòng + chuẩn hoá soLuong từ slCan
    const danhSachNX = [];
    for (const item of phieu.danhSachHang) {
      if (!item.hangHoa) {
        throw new Error(`Dòng "${item.tenHang || item.maHang || '?'}" chưa liên kết hàng hoá`);
      }
      // Tồn kho biến động theo SỐ THỰC XUẤT/NHẬP (thucXuat) do thủ kho điền khi duyệt.
      // Nếu chưa điền (thucXuat = 0) thì fallback về số đề nghị (slCan).
      const sl = Number(item.thucXuat) > 0 ? Number(item.thucXuat) : Number(item.slCan);
      if (!Number.isFinite(sl) || sl <= 0) {
        throw new Error(`Số lượng thực xuất/nhập không hợp lệ cho dòng "${item.tenHang || item.maHang}"`);
      }
      danhSachNX.push({ hangHoa: item.hangHoa, soLuong: sl });
    }
    if (danhSachNX.length === 0) throw new Error('Phiếu không có dòng hàng nào');

    // Hàng trả lại nhập về theo đúng đơn giá lúc xuất gốc
    const donGiaGoc = laTraLai ? await layDonGiaXuatGoc(phieu.phieuXuatGoc, session) : {};

    const phieuNXId = new mongoose.Types.ObjectId();
    const maPhieuNX = await sinhMaPhieuNX(loaiNX, session);

    // Cập nhật TonKho + ghi TheKho cho từng dòng.
    // Giá vốn — bình quân gia quyền liên hoàn. Phiếu đề nghị không có ô đơn giá nên
    // dòng NHẬP thường kế thừa đơn giá bình quân hiện hành (xem utils/giaVon.js).
    const theKhoEntries = [];
    for (const row of danhSachNX) {
      const { dongTheKho } = await ghiBienDongKho({
        session,
        hangHoaId: row.hangHoa,
        soLuong: row.soLuong,
        isNhap,
        loaiTon: laTraLai ? 'CACH_LY' : 'THUONG',
        donGiaNhap: laTraLai ? donGiaGoc[String(row.hangHoa)] : undefined,
        viTri: phieu.khoXuat || 'Kho Tổng',
      });
      if (laTraLai) row.donGia = dongTheKho.donGiaVon;

      theKhoEntries.push({
        ...dongTheKho,
        phieu: phieuNXId,
        phieuThamChieu: phieu.maPhieu,
        dienGiai: phieu.lyDo || `Hoàn tất ${phieu.maPhieu}`,
        nguoiThucHien: req.user._id,
        ngayGiaoDich: new Date(),
      });
    }

    await PhieuNhapXuat.create([{
      _id: phieuNXId,
      maPhieu: maPhieuNX,
      loaiPhieu: loaiNX,
      nguoiThucHien: req.user._id,
      phieuThamChieu: phieu.maPhieu,
      doiTac: phieu.boPhan || '',
      danhSachHang: danhSachNX,
      trangThai: 'HOAN_THANH',
      ghiChu: `Tự sinh từ phiếu đề nghị ${phieu.maPhieu}`,
    }], { session });

    await TheKho.insertMany(theKhoEntries, { session });

    phieu.trangThai = 'HOAN_THANH';
    await phieu.save({ session });

    await session.commitTransaction();

    const populated = await PhieuDeNghi.findById(phieu._id).populate(POPULATE_PDN);
    res.json(populated);
  } catch (error) {
    await session.abortTransaction();
    logger.error('hoanTatPhieu PhieuDeNghi Transaction Failed: %s', error.message);
    res.status(400).json({ message: error.message });
  } finally {
    session.endSession();
  }
};

// PUT /api/phieudenghi/:id/tuchoi
export const tuChoiPhieu = async (req, res) => {
  try {
    const phieu = await PhieuDeNghi.findById(req.params.id);
    if (!phieu) return res.status(404).json({ message: 'Không tìm thấy phiếu' });
    if (phieu.trangThai === 'HOAN_THANH')
      return res.status(400).json({ message: 'Không thể từ chối phiếu đã hoàn thành' });
    phieu.trangThai = 'TU_CHOI';
    if (req.body.ghiChu) phieu.ghiChu = req.body.ghiChu;
    await phieu.save();
    res.json(phieu);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};
