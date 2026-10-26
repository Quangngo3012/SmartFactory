import TonKho from '../models/TonKho.js';
import HangHoa from '../models/HangHoa.js';
import TheKho from '../models/TheKho.js';
import logger from '../utils/logger.js';

// @desc    Lấy toàn bộ danh sách tồn kho tổng
// @route   GET /api/tonkho
// @access  Private (Thủ kho, Quản đốc, Admin)
export const getTonKho = async (req, res) => {
  try {
    const tonKhoList = await TonKho.find({})
      .populate('hangHoa', 'maHangHoa tenHangHoa loaiHangHoa donViTinh')
      .sort({ updatedAt: -1 });
    
    res.json(tonKhoList);
  } catch (error) {
    logger.error('getTonKho failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi khi lấy dữ liệu tồn kho', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Lấy báo cáo Nhập Xuất Tồn
// @route   GET /api/tonkho/baocao
// @access  Private
export const getTonKhoReport = async (req, res) => {
  try {
    const { fromDate, toDate } = req.query;
    
    // Parse dates
    let start = new Date(0);
    let end = new Date();
    
    if (fromDate) {
      start = new Date(fromDate);
      start.setHours(0, 0, 0, 0);
    }
    if (toDate) {
      end = new Date(toDate);
      end.setHours(23, 59, 59, 999);
    }

    const hangHoasList = await HangHoa.find({}).lean();
    
    const tonKhoHienTaiMap = new Map();
    const tonKhoList = await TonKho.find({}).lean();
    tonKhoList.forEach(tk => {
        tonKhoHienTaiMap.set(tk.hangHoa.toString(), tk.soLuong);
    });

    // Báo cáo NXT chỉ tính tồn THƯỜNG — dòng thẻ kho của ô cách ly có tonTruoc/tonSau riêng,
    // trộn vào sẽ làm sai tồn đầu/cuối kỳ. Dòng cũ không có loaiTon vẫn khớp $ne.
    const khongCachLy = { loaiTon: { $ne: 'CACH_LY' } };

    // 1. Lấy tổng Nhập/Xuất trong kỳ
    const summary = await TheKho.aggregate([
      { $match: { ngayGiaoDich: { $gte: start, $lte: end }, ...khongCachLy } },
      { $group: {
          _id: { hangHoa: "$hangHoa", loai: "$loaiGiaoDich" },
          tong: { $sum: "$soLuongGiaoDich" }
        }
      }
    ]);
    const nhapMap = new Map();
    const xuatMap = new Map();
    summary.forEach(s => {
      const hId = s._id.hangHoa.toString();
      if (s._id.loai === 'NHAP') nhapMap.set(hId, s.tong);
      if (s._id.loai === 'XUAT') xuatMap.set(hId, s.tong);
    });

    // 2. Lấy tồn cuối cùng TRƯỚC kỳ
    const tonDauKyItems = await TheKho.aggregate([
      { $match: { ngayGiaoDich: { $lt: start }, ...khongCachLy } },
      { $sort: { hangHoa: 1, ngayGiaoDich: -1 } },
      { $group: {
          _id: "$hangHoa",
          tonSau: { $first: "$tonSau" }
      }}
    ]);
    const tonDauMap = new Map(tonDauKyItems.map(t => [t._id.toString(), t.tonSau]));

    // 3. Lấy tồn trước tiên NẾU không có giao dịch trước kỳ
    const firstTxItems = await TheKho.aggregate([
      { $match: { ngayGiaoDich: { $gte: start }, ...khongCachLy } },
      { $sort: { hangHoa: 1, ngayGiaoDich: 1 } },
      { $group: {
          _id: "$hangHoa",
          tonTruoc: { $first: "$tonTruoc" }
      }}
    ]);
    const firstTxMap = new Map(firstTxItems.map(t => [t._id.toString(), t.tonTruoc]));

    const result = hangHoasList.map(hh => {
      const hhId = hh._id.toString();
      const nhapTrongKy = nhapMap.get(hhId) || 0;
      const xuatTrongKy = xuatMap.get(hhId) || 0;
      
      let tonDauKy = tonDauMap.get(hhId);
      if (tonDauKy === undefined) tonDauKy = firstTxMap.get(hhId);
      if (tonDauKy === undefined) tonDauKy = tonKhoHienTaiMap.get(hhId) || 0;
      
      const tonCuoiKy = tonDauKy + nhapTrongKy - xuatTrongKy;

      return {
        _id: hh._id,
        maHangHoa: hh.maHangHoa,
        tenHangHoa: hh.tenHangHoa,
        loaiHangHoa: hh.loaiHangHoa,
        donViTinh: hh.donViTinh || '',
        tonDauKy,
        nhapTrongKy,
        xuatTrongKy,
        tonCuoiKy
      };
    });

    res.json(result);
  } catch (error) {
    logger.error('getTonKhoReport failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi lấy báo cáo tồn kho' });
  }
};

// @desc    Tạo dữ liệu tồn kho giả lập (Chỉ dùng cho môi trường Test)
// @route   POST /api/tonkho/init
// @access  Private/Admin
export const initTonKho = async (req, res) => {
  try {
    const hangHoasList = await HangHoa.find({});
    
    if (hangHoasList.length === 0) {
      return res.status(400).json({ message: 'Chưa có hàng hoá nào trong hệ thống để tạo tồn kho' });
    }

    // Xóa tồn kho cũ trước khi init
    await TonKho.deleteMany({});

    const tonKhoData = hangHoasList.map(hh => {
      // Giả lập số lượng: Vật tư (100-5000), Bán thành phẩm (10-100), Thành phẩm (0-50)
      let soLuong = 0;
      if (hh.loaiHangHoa === 'VAT_TU') soLuong = Math.floor(Math.random() * 4900) + 100;
      if (hh.loaiHangHoa === 'BAN_THANH_PHAM') soLuong = Math.floor(Math.random() * 90) + 10;
      if (hh.loaiHangHoa === 'THANH_PHAM') soLuong = Math.floor(Math.random() * 50);

      return {
        hangHoa: hh._id,
        soLuong,
        viTri: 'Kho Tổng'
      };
    });

    await TonKho.insertMany(tonKhoData);

    res.status(201).json({ message: `Đã tạo giả lập tồn kho cho ${tonKhoData.length} mặt hàng.` });
  } catch (error) {
    logger.error('initTonKho failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi server khi giả lập tồn kho', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};
