import TonKho from '../models/TonKho.js';
import KiemTraChatLuong from '../models/KiemTraChatLuong.js';
import KeHoachSanXuat from '../models/KeHoachSanXuat.js';
import LenhSanXuat from '../models/LenhSanXuat.js';
import HangHoa from '../models/HangHoa.js';
import logger from '../utils/logger.js';

// @desc    Lấy dữ liệu tổng quan cho Dashboard
// @route   GET /api/dashboard
// @access  Private
export const getDashboardData = async (req, res) => {
  try {
    // 1. Top 10 tồn kho cao nhất + đếm cảnh báo dưới ngưỡng
    const tonKhoThap = await TonKho.aggregate([
      {
        $lookup: {
          from: HangHoa.collection.name,
          localField: 'hangHoa',
          foreignField: '_id',
          as: 'hangHoa'
        }
      },
      { $unwind: '$hangHoa' },
      {
        $project: {
          tenHangHoa: '$hangHoa.tenHangHoa',
          maHangHoa: '$hangHoa.maHangHoa',
          loaiHangHoa: '$hangHoa.loaiHangHoa',
          soLuong: 1,
          toiThieu: '$hangHoa.tonToiThieu'
        }
      },
      { $sort: { soLuong: -1 } },
      { $limit: 10 }
    ]);

    // Đếm mặt hàng thực sự dưới ngưỡng (cho stat card)
    const soMucCanhBaoAgg = await TonKho.aggregate([
      {
        $lookup: {
          from: HangHoa.collection.name,
          localField: 'hangHoa',
          foreignField: '_id',
          as: 'hangHoa'
        }
      },
      { $unwind: '$hangHoa' },
      {
        $match: {
          $expr: {
            $and: [
              { $gt: ['$hangHoa.tonToiThieu', 0] },
              { $lt: ['$soLuong', '$hangHoa.tonToiThieu'] }
            ]
          }
        }
      },
      { $count: 'total' }
    ]);
    const soMucCanhBao = soMucCanhBaoAgg[0]?.total ?? 0;

    // 2. Kế hoạch sản xuất
    const khsxAgg = await KeHoachSanXuat.aggregate([
      { $group: { _id: '$trangThai', count: { $sum: 1 } } }
    ]);

    const khsxCount = {
      DANG_LAP: 0,
      CHO_DUYET: 0,
      DA_DUYET: 0,
      HOAN_THANH: 0
    };

    khsxAgg.forEach((item) => {
      if (khsxCount[item._id] !== undefined) {
        khsxCount[item._id] = item.count;
      }
    });

    // 3. Lệnh sản xuất
    const lenhAgg = await LenhSanXuat.aggregate([
      { $group: { _id: '$trangThai', count: { $sum: 1 } } }
    ]);
    const lenhCount = { CHUA_THUC_HIEN: 0, DANG_THUC_HIEN: 0, HOAN_THANH: 0, DA_HUY: 0 };
    lenhAgg.forEach(l => { if (lenhCount[l._id] !== undefined) lenhCount[l._id] = l.count; });

    // 4. Tỷ lệ chất lượng (Lấy từ QA-QC)
    const qaqcAgg = await KiemTraChatLuong.aggregate([
      { $unwind: '$danhSachKiemTra' },
      {
        $group: {
          _id: null,
          tongKiemTra: { $sum: '$danhSachKiemTra.soLuongKiemTra' },
          tongDat: { $sum: '$danhSachKiemTra.soLuongDat' },
          tongLoi: { $sum: '$danhSachKiemTra.soLuongLoi' }
        }
      }
    ]);

    const qaqcStats = qaqcAgg[0] || { tongKiemTra: 0, tongDat: 0, tongLoi: 0 };

    res.json({
      tonKhoThap,
      soMucCanhBao,
      khsxCount,
      lenhCount,
      qaqcStats: {
        tongKiemTra: qaqcStats.tongKiemTra,
        tongDat: qaqcStats.tongDat,
        tongLoi: qaqcStats.tongLoi,
        tyLeLoi: qaqcStats.tongKiemTra > 0 ? ((qaqcStats.tongLoi / qaqcStats.tongKiemTra) * 100).toFixed(2) : 0
      }
    });

  } catch (error) {
    logger.error('getDashboardData failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi khi lấy dữ liệu Dashboard', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};
