// MOD-6 · Trang chủ (Dashboard) — chỉ đọc, mọi vai trò. B5 ghi "thuộc MOD-6, không có story riêng"; làm cùng F6.1–F6.3 vì đây là
// trang mọi người vào đầu tiên sau khi đăng nhập. Hình dạng JSON giữ như bản gốc (Dashboard.jsx không phải sửa).
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { TRANG_THAI_KH } from '../models/BomKeHoach.js';
import { TRANG_THAI_LENH, KET_LUAN_QC } from '../models/SanXuatQC.js';

const chon = (sql, replacements) => sequelize.query(sql, { replacements, type: QueryTypes.SELECT });
const demTheoTrangThai = (dong, cacTrangThai) =>
  Object.fromEntries(cacTrangThai.map((t) => [t, dong.find((d) => d.trangThai === t)?.so ?? 0]));

// GET /api/dashboard
export const getDashboard = async (req, res) => {
  const tonKhoThap = await chon(`
    SELECT TOP 10 hh.tenHangHoa, hh.maHangHoa, hh.loaiHangHoa, tk.soLuong, hh.tonToiThieu AS toiThieu
    FROM dbo.TonKho tk JOIN dbo.HangHoa hh ON hh.Id = tk.hangHoaId
    ORDER BY tk.soLuong DESC, hh.maHangHoa`); // tên giữ như bản gốc: thực chất là top 10 tồn NHIỀU nhất (luôn có dữ liệu)
  // Dưới tồn tối thiểu — tính cả mã CHƯA từng nhập (không có dòng TonKho); bản gốc bỏ sót các mã này
  const [{ soMucCanhBao }] = await chon(`
    SELECT COUNT(*) AS soMucCanhBao FROM dbo.HangHoa hh LEFT JOIN dbo.TonKho tk ON tk.hangHoaId = hh.Id
    WHERE hh.tonToiThieu > 0 AND ISNULL(tk.soLuong, 0) < hh.tonToiThieu`);
  const [giaTri] = await chon('SELECT ISNULL(SUM(giaTriTon), 0) AS thuong, ISNULL(SUM(giaTriCachLy), 0) AS cachLy FROM dbo.TonKho');
  const khsx = await chon('SELECT trangThai, COUNT(*) AS so FROM dbo.KeHoachSanXuat GROUP BY trangThai');
  const lenh = await chon('SELECT trangThai, COUNT(*) AS so FROM dbo.LenhSanXuat GROUP BY trangThai');
  // Chất lượng: chỉ phiếu ĐÃ KẾT LUẬN (phiếu nháp chưa có số đạt / lỗi thật — cùng nguyên tắc MOD-4)
  const [qc] = await chon(`
    SELECT ISNULL(SUM(ct.soLuongKiemTra), 0) AS tongKiemTra, ISNULL(SUM(ct.soLuongDat), 0) AS tongDat, ISNULL(SUM(ct.soLuongLoi), 0) AS tongLoi
    FROM dbo.QC_ChiTiet ct JOIN dbo.KiemTraChatLuong p ON p.Id = ct.kiemTraId WHERE p.ketQua IN (:ketLuan)`, { ketLuan: KET_LUAN_QC });

  res.json({
    tonKhoThap,
    soMucCanhBao,
    giaTriTon: giaTri,
    khsxCount: demTheoTrangThai(khsx, TRANG_THAI_KH),
    lenhCount: demTheoTrangThai(lenh, TRANG_THAI_LENH),
    qaqcStats: {
      ...qc,
      tyLeLoi: qc.tongKiemTra > 0 ? ((qc.tongLoi / qc.tongKiemTra) * 100).toFixed(2) : 0,
    },
  });
};
