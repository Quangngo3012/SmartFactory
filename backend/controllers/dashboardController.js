// MOD-6 · Trang chủ (Dashboard) — chỉ đọc, 4 vai trò văn phòng. B5 ghi "thuộc MOD-6, không có story riêng"; làm cùng F6.1–F6.3 vì đây là
// trang mọi người vào đầu tiên sau khi đăng nhập. Hình dạng JSON giữ như bản gốc (Dashboard.jsx không phải sửa).
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { TRANG_THAI_KH, KeHoachSanXuat } from '../models/BomKeHoach.js';
import { TRANG_THAI_LENH, KET_LUAN_QC, LenhSanXuat, LenhSXSanPham } from '../models/SanXuatQC.js';
import HangHoa from '../models/HangHoa.js';
import PhieuDeNghi from '../models/PhieuDeNghi.js';
import { ToSanXuat } from '../models/DanhMuc.js';
import { theoDoiPhieuTraLai } from '../services/hanMucTraLai.js';
import { LoiNghiepVu } from '../utils/loi.js';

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

// ---------- F6.4 · Tiến độ một tổ (Q3, v6) ----------
const LENH_DANG_MO = ['CHUA_THUC_HIEN', 'DANG_THUC_HIEN', 'CHO_QC'];
const ngayDiaPhuong = (d) => new Date(d).toLocaleDateString('en-CA'); // YYYY-MM-DD theo giờ máy chủ
const phanTram = (so, tong) => (tong > 0 ? Math.round((so / tong) * 100) : 0);

// GET /api/dashboard/tien-do-to — CHỈ ĐỌC (tổ trưởng không báo tiến độ — SV chốt).
// Tổ trưởng: luôn là TỔ CỦA TÀI KHOẢN, tham số trình duyệt gửi lên bị bỏ qua → không xem trộm tổ khác được.
// Quản trị / Quản đốc: chọn tổ bằng ?toSanXuatId=.
export const getTienDoTo = async (req, res) => {
  const toId = req.user.vaiTro === 'TO_TRUONG' ? req.user.toSanXuatId : req.query.toSanXuatId;
  if (!toId) throw new LoiNghiepVu(400, 'Vui lòng chọn tổ sản xuất');
  const to = await ToSanXuat.findByPk(toId, { attributes: ['id', 'maTo', 'tenTo', 'trangThai'] });
  if (!to) throw new LoiNghiepVu(404, 'Không tìm thấy tổ sản xuất');

  // "Hoàn thành trong tháng" theo updatedAt: lệnh chỉ đổi sang HOAN_THANH qua lenh.update() và sau đó không sửa được nữa
  const dauThang = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const [lenhDem] = await chon(`
    SELECT ISNULL(SUM(CASE WHEN trangThai IN ('CHUA_THUC_HIEN', 'DANG_THUC_HIEN') THEN 1 ELSE 0 END), 0) AS lenhDangLam,
           ISNULL(SUM(CASE WHEN trangThai = 'CHO_QC' THEN 1 ELSE 0 END), 0) AS lenhChoQC,
           ISNULL(SUM(CASE WHEN trangThai = 'HOAN_THANH' AND updatedAt >= :dauThang THEN 1 ELSE 0 END), 0) AS lenhHoanThanhThang
    FROM dbo.LenhSanXuat WHERE toSanXuatId = :to`, { to: to.id, dauThang });
  const [{ phieuChoDuyet }] = await chon(
    "SELECT COUNT(*) AS phieuChoDuyet FROM dbo.PhieuDeNghi WHERE toSanXuatId = :to AND trangThai = 'CHO_DUYET'", { to: to.id });

  const homNay = ngayDiaPhuong(new Date());
  const lenh = await LenhSanXuat.findAll({
    where: { toSanXuatId: to.id, trangThai: LENH_DANG_MO },
    include: [
      { model: KeHoachSanXuat, as: 'keHoach', attributes: ['id', 'maKeHoach'] },
      { model: LenhSXSanPham, as: 'danhSachSanPham', include: [{ model: HangHoa, as: 'sanPham', attributes: ['id', 'maHangHoa', 'tenHangHoa', 'donViTinh'] }] },
    ],
    order: [['id', 'ASC'], [{ model: LenhSXSanPham, as: 'danhSachSanPham' }, 'id', 'ASC']],
  });
  const lenhDangMo = lenh.map((l) => {
    const dong = l.danhSachSanPham.map((d) => ({
      sanPham: d.sanPham, soLuongYeuCau: Number(d.soLuongYeuCau), soLuongDaLam: Number(d.soLuongDaLam),
      soLuongDat: Number(d.soLuongDat), soLuongHuy: Number(d.soLuongHuy), soLuongSuaLai: Number(d.soLuongSuaLai),
    }));
    const tong = (k) => dong.reduce((s, d) => s + d[k], 0);
    return {
      id: l.id, maLenh: l.maLenh, trangThai: l.trangThai, keHoach: l.keHoach, ngayPhatLenh: l.ngayPhatLenh, ngayYeuCau: l.ngayYeuCau,
      quaHan: !!l.ngayYeuCau && ngayDiaPhuong(l.ngayYeuCau) < homNay,
      phanTramDaLam: phanTram(tong('soLuongDaLam'), tong('soLuongYeuCau')), // tổ tự khai
      phanTramDat: phanTram(tong('soLuongDat'), tong('soLuongYeuCau')),     // QC đã kết luận đạt
      danhSachSanPham: dong,
    };
  }).sort((a, b) => ((a.ngayYeuCau ? 0 : 1) - (b.ngayYeuCau ? 0 : 1)) || (new Date(a.ngayYeuCau) - new Date(b.ngayYeuCau)) || a.id - b.id);

  // Phiếu đề nghị gần đây; phiếu trả lại đã nhập cách ly thì kèm số còn chờ QC kết luận (cùng phép tính F5.6)
  const phieu = await PhieuDeNghi.findAll({
    where: { toSanXuatId: to.id },
    attributes: ['id', 'maPhieu', 'loaiPhieu', 'ngay', 'trangThai'],
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
    limit: 8,
  });
  const phieuGanDay = [];
  for (const p of phieu) {
    let choQC = null;
    if (p.loaiPhieu === 'TRA_LAI_SX' && p.trangThai === 'HOAN_THANH') {
      choQC = (await theoDoiPhieuTraLai(p)).theoHang.reduce((s, h) => s + h.choQC, 0);
    }
    phieuGanDay.push({ ...p.toJSON(), choQC });
  }

  res.json({
    to: { id: to.id, maTo: to.maTo, tenTo: to.tenTo },
    soLieu: { ...lenhDem, phieuChoDuyet },
    lenhDangMo,
    phieuGanDay,
  });
};
