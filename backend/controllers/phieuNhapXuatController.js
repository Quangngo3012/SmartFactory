import mongoose from 'mongoose';
import PhieuNhapXuat from '../models/PhieuNhapXuat.js';
import TonKho from '../models/TonKho.js';
import HangHoa from '../models/HangHoa.js';
import TheKho from '../models/TheKho.js';
import logger from '../utils/logger.js';
import { tinhGiaVon } from '../utils/giaVon.js';

// @desc    Tạo phiếu nhập/xuất mới và cập nhật tồn kho (Sử dụng Transactions)
// @route   POST /api/phieunhapxuat
// @access  Private (Admin, Thu Kho)
export const createPhieu = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { loaiPhieu, phieuThamChieu, danhSachHang, ghiChu, toSanXuat, doiTac, ngayThucHien } = req.body;

    if (!danhSachHang || danhSachHang.length === 0) {
      throw new Error('Danh sách hàng hoá không được để trống');
    }

    const isNhap = loaiPhieu.startsWith('NHAP');
    const heSo = isNhap ? 1 : -1;

    // Sinh mã phiếu
    const count = await PhieuNhapXuat.countDocuments({ 
      loaiPhieu: { $regex: isNhap ? '^NHAP' : '^XUAT' } 
    }).session(session);
    const prefix = isNhap ? 'PN' : 'PX';
    const maPhieu = `${prefix}-${String(count + 1).padStart(4, '0')}`;

    // ── Chuẩn hoá dòng hàng: quy đổi về ĐƠN VỊ CƠ SỞ trước khi ghi kho ──
    //   soLuong (client gửi) = lượng thực đo theo đơn vị cơ sở → số ghi vào kho.
    //   NHAP_MUA có quy đổi: đơn giá cơ sở = (soLuongMua × donGiaMua) / soLuong.
    //   Backend là NGUỒN CHUẨN của đơn giá cơ sở — không tin số client tự tính.
    const chuanList = [];
    for (const item of danhSachHang) {
      const hh = await HangHoa.findById(item.hangHoa).session(session);
      if (!hh) {
        throw new Error(`Không tìm thấy hàng hoá với ID ${item.hangHoa}`);
      }
      const soLuongBase = Number(item.soLuong);
      if (!Number.isFinite(soLuongBase) || soLuongBase <= 0) {
        throw new Error(`Số lượng không hợp lệ cho mã [${hh.maHangHoa}] ${hh.tenHangHoa}`);
      }

      const line = { hangHoa: item.hangHoa, soLuong: soLuongBase, donGia: Number(item.donGia) || 0 };

      const coQuyDoi = isNhap && loaiPhieu === 'NHAP_MUA' && hh.kieuQuyDoi && hh.kieuQuyDoi !== 'KHONG';
      if (coQuyDoi && Number(item.soLuongMua) > 0) {
        const slMua = Number(item.soLuongMua);
        const dgMua = Number(item.donGiaMua) || 0;
        line.soLuongMua = slMua;
        line.donViMua = item.donViMua || hh.donViMua || '';
        line.donGiaMua = dgMua;
        if (item.quyCachLo) line.quyCachLo = String(item.quyCachLo).slice(0, 120);
        // Đơn giá cơ sở = tổng tiền mua / lượng thực đo
        if (dgMua > 0) {
          line.donGia = Math.round(((slMua * dgMua) / soLuongBase) * 10000) / 10000;
        }
      }

      chuanList.push({ line, hh, soLuongBase });
    }

    const [phieu] = await PhieuNhapXuat.create([{
      maPhieu,
      loaiPhieu,
      nguoiThucHien: req.user._id,
      phieuThamChieu,
      toSanXuat: toSanXuat || undefined,
      doiTac,
      danhSachHang: chuanList.map(c => c.line),
      trangThai: 'HOAN_THANH',
      ghiChu,
      ...(ngayThucHien ? { ngayThucHien: new Date(ngayThucHien) } : {}),
    }], { session });

    const theKhoEntries = [];

    // 1. Xử lý từng hàng hoá (đã ở đơn vị cơ sở)
    for (const { line, hh, soLuongBase } of chuanList) {
      const soLuongGiaoDich = soLuongBase;

      let tk = await TonKho.findOne({ hangHoa: line.hangHoa }).session(session);
      const tonTruoc = tk ? tk.soLuong : 0;
      const giaTriTruoc = tk ? (Number(tk.giaTriTon) || 0) : 0;

      // Kiểm tra tồn kho nếu là xuất
      if (!isNhap) {
        if (!tk || tk.soLuong < soLuongGiaoDich) {
          throw new Error(`Hàng hoá [${hh.maHangHoa}] ${hh.tenHangHoa} không đủ tồn kho (Hiện có: ${tonTruoc}, Cần: ${soLuongGiaoDich})`);
        }
      }

      const tonSau = tonTruoc + (soLuongGiaoDich * heSo);
      if (tonSau < 0) {
        throw new Error(`Tồn kho âm cho mã [${hh.maHangHoa}] ${hh.tenHangHoa}`);
      }

      if (isNhap && Number(line.donGia) < 0) {
        throw new Error(`Đơn giá nhập không hợp lệ cho mã [${hh.maHangHoa}] ${hh.tenHangHoa}`);
      }

      // Giá vốn — bình quân gia quyền liên hoàn
      const { donGiaVon, thanhTienVon, giaTriTon: giaTriSau, donGiaBinhQuan } = tinhGiaVon({
        isNhap,
        tonSau,
        giaTriTruoc,
        donGiaBinhQuanTruoc: tk ? tk.donGiaBinhQuan : 0,
        soLuong: soLuongGiaoDich,
        donGiaNhap: line.donGia,
      });

      // Cập nhật hoặc tạo mới tồn kho
      if (tk) {
        tk.soLuong = tonSau;
        tk.giaTriTon = giaTriSau;
        tk.donGiaBinhQuan = donGiaBinhQuan;
        await tk.save({ session });
      } else {
        await TonKho.create([{
          hangHoa: line.hangHoa,
          soLuong: tonSau,
          giaTriTon: giaTriSau,
          donGiaBinhQuan,
          viTri: 'Kho Tổng'
        }], { session });
      }

      // Ghi vết quy đổi vào diễn giải thẻ kho
      const quyDoiNote = line.soLuongMua
        ? `Nhập ${line.soLuongMua} ${line.donViMua || ''} → ${soLuongBase} ${hh.donViTinh || ''}${line.quyCachLo ? ` (${line.quyCachLo})` : ''}`.replace(/\s+/g, ' ').trim()
        : '';

      // Chuẩn bị dữ liệu Thẻ Kho
      theKhoEntries.push({
        hangHoa: line.hangHoa,
        phieu: phieu._id,
        loaiGiaoDich: isNhap ? 'NHAP' : 'XUAT',
        soLuongGiaoDich,
        tonTruoc,
        tonSau,
        donGiaVon,
        thanhTienVon,
        phieuThamChieu: maPhieu,
        dienGiai: [ghiChu || phieuThamChieu || '', quyDoiNote].filter(Boolean).join(' · '),
        nguoiThucHien: req.user._id,
        ngayGiaoDich: phieu.ngayThucHien
      });
    }

    // 2. Lưu Thẻ Kho
    await TheKho.insertMany(theKhoEntries, { session });

    await session.commitTransaction();
    res.status(201).json(phieu);
  } catch (error) {
    await session.abortTransaction();
    logger.error('createPhieu Transaction Failed: %s', error.message);
    res.status(400).json({ message: error.message });
  } finally {
    session.endSession();
  }
};

// @desc    Lấy danh sách Phiếu Nhập Xuất
export const getPhieuList = async (req, res) => {
  try {
    const filter = {};
    if (req.query.loaiPhieu === 'NHAP') filter.loaiPhieu = { $regex: '^NHAP' };
    else if (req.query.loaiPhieu === 'XUAT') filter.loaiPhieu = { $regex: '^XUAT' };

    if (req.query.keyword) {
      const kw = { $regex: String(req.query.keyword).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
      filter.$or = [{ maPhieu: kw }, { phieuThamChieu: kw }, { doiTac: kw }];
    }
    if (req.query.fromDate || req.query.toDate) {
      filter.ngayThucHien = {};
      if (req.query.fromDate) { const d = new Date(req.query.fromDate); d.setHours(0,0,0,0); filter.ngayThucHien.$gte = d; }
      if (req.query.toDate)   { const d = new Date(req.query.toDate);   d.setHours(23,59,59,999); filter.ngayThucHien.$lte = d; }
    }

    if (req.query.page) {
      const page  = Math.max(1, Number(req.query.page));
      const limit = Math.min(100, Number(req.query.limit) || 20);
      const total = await PhieuNhapXuat.countDocuments(filter);
      const data  = await PhieuNhapXuat.find(filter)
        .populate('nguoiThucHien', 'hoTen')
        .populate('danhSachHang.hangHoa', 'maHangHoa tenHangHoa donViTinh')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit);
      return res.json({ data, total, page, pages: Math.ceil(total / limit) });
    }

    const list = await PhieuNhapXuat.find(filter)
      .populate('nguoiThucHien', 'hoTen')
      .populate('danhSachHang.hangHoa', 'maHangHoa tenHangHoa donViTinh')
      .sort({ createdAt: -1 });
    res.json(list);
  } catch (error) {
    res.status(500).json({ message: 'Lỗi khi lấy danh sách phiếu' });
  }
};

export const getPhieuChiTiet = async (req, res) => {
  try {
    const phieu = await PhieuNhapXuat.findById(req.params.id)
      .populate('nguoiThucHien', 'hoTen')
      .populate('danhSachHang.hangHoa');
    if (!phieu) return res.status(404).json({ message: 'Không tìm thấy phiếu' });
    res.json(phieu);
  } catch (error) {
    res.status(500).json({ message: 'Lỗi khi lấy chi tiết phiếu' });
  }
};
