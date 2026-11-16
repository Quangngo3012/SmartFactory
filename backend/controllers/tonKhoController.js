// MOD-6 · Báo cáo kho (chỉ đọc) — SRS Bước 5 F6.1–F6.3, story US-CH-03. Cuối file: kiểm kê / điều chỉnh tồn (F5.8, US-TK-06) — ghi qua F5.0.
// Mọi số đọc từ TonKho / TheKho do F5.0 ghi — báo cáo không tự tính lại giá vốn.
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import HangHoa from '../models/HangHoa.js';
import { LoiNghiepVu } from '../utils/loi.js';
import { mauLike } from '../utils/timKiem.js';
import { docSoFile, docChuoiFile, khoaMa, kiemDanhSachImport, soDong } from '../utils/docFile.js';
import { lapPhieuKhoHeThong } from '../services/khoService.js';

const LOAI_HANG = ['VAT_TU', 'BAN_THANH_PHAM', 'THANH_PHAM'];
const chon = (sql, replacements) => sequelize.query(sql, { replacements, type: QueryTypes.SELECT });
const homNay = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD theo giờ máy chủ (+07)

// US-CH-03 AC4 🔧 — ngày phải đúng dạng YYYY-MM-DD có thật, và từ ngày ≤ đến ngày; sai thì không chạy truy vấn
function docKhoangNgay(fromDate, toDate, { macDinhTu = null, macDinhDen = null } = {}) {
  const hopLe = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T00:00:00`).toLocaleDateString('en-CA') === s;
  const tu = fromDate ? String(fromDate) : macDinhTu;
  const den = toDate ? String(toDate) : macDinhDen;
  if ((tu && !hopLe(tu)) || (den && !hopLe(den)) || (tu && den && tu > den)) {
    throw new LoiNghiepVu(400, 'Khoảng thời gian không hợp lệ');
  }
  return { tu, den };
}

// F6.1 · GET /api/tonkho — mọi vai trò. HangHoa LEFT JOIN TonKho: mặt hàng chưa từng nhập cũng hiện (tồn 0).
// Tách tồn THƯỜNG (xuất được) và tồn CÁCH LY (hàng lỗi chờ QC — không xuất được) — US-CH-03 AC3.
// ?keyword= (mã / tên) · ?loaiHangHoa= · ?duoiToiThieu=1 · ?page=&limit= (không có page → trả mảng)
export const getTonKho = async (req, res) => {
  const { keyword, loaiHangHoa, duoiToiThieu } = req.query;
  const dieuKien = ['1 = 1'];
  const thamSo = {};
  if (keyword) {
    dieuKien.push('(hh.maHangHoa LIKE :mau OR hh.tenHangHoa LIKE :mau)');
    thamSo.mau = mauLike(keyword);
  }
  if (LOAI_HANG.includes(loaiHangHoa)) {
    dieuKien.push('hh.loaiHangHoa = :loai');
    thamSo.loai = loaiHangHoa;
  }
  if (duoiToiThieu === '1') dieuKien.push('hh.tonToiThieu > 0 AND ISNULL(tk.soLuong, 0) < hh.tonToiThieu');
  const tu = `FROM dbo.HangHoa hh LEFT JOIN dbo.TonKho tk ON tk.hangHoaId = hh.Id WHERE ${dieuKien.join(' AND ')}`;
  const cot = `hh.Id AS hangHoaId, hh.maHangHoa, hh.tenHangHoa, hh.donViTinh, hh.loaiHangHoa, hh.tonToiThieu,
    ISNULL(tk.soLuong, 0) AS soLuong, ISNULL(tk.donGiaBinhQuan, 0) AS donGiaBinhQuan, ISNULL(tk.giaTriTon, 0) AS giaTriTon,
    ISNULL(tk.soLuongCachLy, 0) AS soLuongCachLy, ISNULL(tk.giaTriCachLy, 0) AS giaTriCachLy, ISNULL(tk.viTri, '') AS viTri`;
  const dinhDang = (d) => ({
    hangHoaId: d.hangHoaId,
    hangHoa: { id: d.hangHoaId, maHangHoa: d.maHangHoa, tenHangHoa: d.tenHangHoa, donViTinh: d.donViTinh, loaiHangHoa: d.loaiHangHoa, tonToiThieu: d.tonToiThieu },
    soLuong: d.soLuong, donGiaBinhQuan: d.donGiaBinhQuan, giaTriTon: d.giaTriTon,
    soLuongCachLy: d.soLuongCachLy, giaTriCachLy: d.giaTriCachLy, viTri: d.viTri,
    duoiToiThieu: d.tonToiThieu > 0 && d.soLuong < d.tonToiThieu, // bản gốc tô đỏ cứng "vật tư < 50" — nay theo tồn tối thiểu của từng mã
  });
  const thuTu = 'ORDER BY hh.loaiHangHoa, hh.maHangHoa';

  if (!req.query.page) return res.json((await chon(`SELECT ${cot} ${tu} ${thuTu}`, thamSo)).map(dinhDang));
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 50));
  const [{ total }] = await chon(`SELECT COUNT(*) AS total ${tu}`, thamSo);
  const dong = await chon(`SELECT ${cot} ${tu} ${thuTu} OFFSET :bo ROWS FETCH NEXT :lay ROWS ONLY`,
    { ...thamSo, bo: (page - 1) * limit, lay: limit });
  res.json({ data: dong.map(dinhDang), total, page, pages: Math.ceil(total / limit) });
};

// F6.2 · GET /api/tonkho/lichsu?maHangHoa= — mọi vai trò. Thẻ kho một mặt hàng, MỚI GHI SỔ TRƯỚC.
// Sắp theo THỨ TỰ GHI SỔ (Id), không theo ngày chứng từ: phiếu được ghi lùi ngày (MOD-5) → sắp theo ngày thì tồn trước / tồn sau
// không còn nối tiếp. Liên hoàn tính trong TỪNG Ô tồn (thường / cách ly) — CSDL bảo đảm khi ghi (CK_TheKho_lienHoan).
// ?fromDate=&toDate= (ngày chứng từ) · ?loaiTon=THUONG|CACH_LY · ?page=&limit=
export const getTheKho = async (req, res) => {
  const ma = String(req.query.maHangHoa || '').trim();
  if (!ma) throw new LoiNghiepVu(400, 'Vui lòng nhập mã hàng hoá');
  const { tu, den } = docKhoangNgay(req.query.fromDate, req.query.toDate);
  const hangHoa = await HangHoa.findOne({ where: { maHangHoa: ma }, attributes: ['id', 'maHangHoa', 'tenHangHoa', 'donViTinh', 'loaiHangHoa'] });
  if (!hangHoa) throw new LoiNghiepVu(404, 'Không tìm thấy mã hàng hoá');

  const dieuKien = ['k.hangHoaId = :id'];
  const thamSo = { id: hangHoa.id };
  if (tu) { dieuKien.push('k.ngayGiaoDich >= CAST(:tu AS DATE)'); thamSo.tu = tu; }
  if (den) { dieuKien.push('k.ngayGiaoDich < DATEADD(DAY, 1, CAST(:den AS DATE))'); thamSo.den = den; }
  if (['THUONG', 'CACH_LY'].includes(req.query.loaiTon)) { dieuKien.push('k.loaiTon = :loaiTon'); thamSo.loaiTon = req.query.loaiTon; }
  const where = dieuKien.join(' AND ');

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 25));
  const [{ total }] = await chon(`SELECT COUNT(*) AS total FROM dbo.TheKho k WHERE ${where}`, thamSo);
  const dong = await chon(`
    SELECT k.Id AS id, k.ngayGiaoDich, k.loaiGiaoDich, k.loaiTon, k.soLuongGiaoDich, k.tonTruoc, k.tonSau,
           k.donGiaVon, k.thanhTienVon, k.phieuThamChieu, k.dienGiai,
           p.Id AS phieuId, p.maPhieu, p.loaiPhieu, p.phieuThamChieu AS chungTuGoc, nd.hoTen
    FROM dbo.TheKho k JOIN dbo.PhieuNhapXuat p ON p.Id = k.phieuId JOIN dbo.NguoiDung nd ON nd.Id = k.nguoiThucHien
    WHERE ${where} ORDER BY k.Id DESC OFFSET :bo ROWS FETCH NEXT :lay ROWS ONLY`, { ...thamSo, bo: (page - 1) * limit, lay: limit });
  const [ton] = await chon('SELECT soLuong, soLuongCachLy FROM dbo.TonKho WHERE hangHoaId = :id', { id: hangHoa.id });

  res.json({
    hangHoa,
    tonHienTai: ton ? ton.soLuong : null, // null = chưa từng có giao dịch
    tonCachLy: ton ? ton.soLuongCachLy : 0,
    total, page, pages: Math.ceil(total / limit),
    transactions: dong.map(({ phieuId, maPhieu, loaiPhieu, chungTuGoc, hoTen, ...d }) => ({
      ...d, phieu: { id: phieuId, maPhieu, loaiPhieu, phieuThamChieu: chungTuGoc }, nguoiThucHien: { hoTen },
    })),
  });
};

// F6.3 · GET /api/tonkho/baocao?fromDate=&toDate= — mọi vai trò. Nhập – xuất – tồn theo kỳ (ngày chứng từ), MỘT câu SQL.
// Chỉ ô THƯỜNG: hàng cách ly không phải tồn dùng được (US-CH-03 AC2). Hàng về tồn thường sau QC (GIAI_PHONG_CACH_LY) là một lần nhập.
// Mặc định: từ đầu tới hôm nay. Bỏ các mã không có số liệu gì trong kỳ (đầu = nhập = xuất = 0) — xưởng có hàng trăm mã.
export const getBaoCaoNXT = async (req, res) => {
  const { tu, den } = docKhoangNgay(req.query.fromDate, req.query.toDate, { macDinhTu: '1900-01-01', macDinhDen: homNay() });
  const dong = await chon(`
    WITH Ky AS (
      SELECT hh.Id AS hangHoaId, hh.maHangHoa, hh.tenHangHoa, hh.donViTinh, hh.loaiHangHoa,
             ISNULL(SUM(CASE WHEN tk.ngayGiaoDich < CAST(:tu AS DATE)
                             THEN IIF(tk.loaiGiaoDich = 'NHAP', 1, -1) * tk.soLuongGiaoDich END), 0) AS tonDauKy,
             ISNULL(SUM(CASE WHEN tk.ngayGiaoDich >= CAST(:tu AS DATE) AND tk.loaiGiaoDich = 'NHAP' THEN tk.soLuongGiaoDich END), 0) AS nhapTrongKy,
             ISNULL(SUM(CASE WHEN tk.ngayGiaoDich >= CAST(:tu AS DATE) AND tk.loaiGiaoDich = 'XUAT' THEN tk.soLuongGiaoDich END), 0) AS xuatTrongKy
      FROM dbo.HangHoa hh
      LEFT JOIN dbo.TheKho tk ON tk.hangHoaId = hh.Id AND tk.loaiTon = 'THUONG'
                              AND tk.ngayGiaoDich < DATEADD(DAY, 1, CAST(:den AS DATE))
      GROUP BY hh.Id, hh.maHangHoa, hh.tenHangHoa, hh.donViTinh, hh.loaiHangHoa
    )
    SELECT *, tonDauKy + nhapTrongKy - xuatTrongKy AS tonCuoiKy
    FROM Ky WHERE tonDauKy <> 0 OR nhapTrongKy <> 0 OR xuatTrongKy <> 0
    ORDER BY loaiHangHoa, maHangHoa`, { tu, den });
  res.json(dong);
};

// ---------- Kiểm kê / điều chỉnh tồn kho (US-TK-06) ----------
// POST /api/tonkho/kiem-ke — ADMIN, THU_KHO. Thân: { ghiChu, items: [{ dong, maHangHoa | hangHoaId, soLuongThucTe }] }
// Dùng cho cả ba thao tác trên trang Tồn kho: sửa tồn một mã, đưa tồn về 0, nạp file kiểm kê Excel.
// KHÔNG sửa thẳng bảng TonKho (SRS D8 — một đường ghi kho): chênh lệch được ghi thành phiếu NHẬP KHÁC (thừa) và / hoặc XUẤT KHÁC (thiếu)
// qua F5.0, nên thẻ kho luôn giải thích được vì sao tồn đổi. Chỉ điều chỉnh tồn THƯỜNG; tồn cách ly do QC xử lý (F4.6).
// Có dòng lỗi thì không ghi dòng nào.
export const kiemKe = async (req, res) => {
  const { items } = req.body;
  const ghiChu = docChuoiFile(req.body.ghiChu);
  if (!ghiChu) throw new LoiNghiepVu(400, 'Phải ghi lý do điều chỉnh tồn kho');
  if (ghiChu.length > 500) throw new LoiNghiepVu(400, 'Lý do tối đa 500 ký tự');
  const loiKhung = kiemDanhSachImport(items);
  if (loiKhung) throw new LoiNghiepVu(400, loiKhung);

  const dsHang = await HangHoa.findAll({ attributes: ['id', 'maHangHoa', 'tenHangHoa'] });
  const theoMa = new Map(dsHang.map((h) => [khoaMa(h.maHangHoa), h]));
  const theoId = new Map(dsHang.map((h) => [h.id, h]));

  const dongLoi = [];
  const hopLe = [];
  const daGap = new Map();
  items.forEach((it, i) => {
    const dong = soDong(it, i);
    const ma = docChuoiFile(it?.maHangHoa);
    const loi = (lyDo) => dongLoi.push({ dong, ma: ma || String(it?.hangHoaId ?? ''), lyDo });
    const hh = it?.hangHoaId ? theoId.get(Number(it.hangHoaId)) : theoMa.get(khoaMa(ma));
    if (!ma && !it?.hangHoaId) return loi('Thiếu mã hàng hoá');
    if (!hh) return loi(`Không có mã "${ma || it.hangHoaId}" trong danh mục hàng hoá`);
    if (daGap.has(hh.id)) return loi(`Mã lặp lại (đã có ở dòng ${daGap.get(hh.id)})`);
    daGap.set(hh.id, dong);
    const sl = docSoFile(it.soLuongThucTe, 'Số lượng thực tế');
    if (sl.loi) return loi(sl.loi);
    hopLe.push({ hangHoa: hh, thucTe: sl.so });
  });
  if (dongLoi.length) {
    dongLoi.sort((a, b) => a.dong - b.dong);
    return res.status(400).json({ message: `Có ${dongLoi.length} dòng lỗi — chưa điều chỉnh dòng nào. Hãy sửa rồi nạp lại.`, dongLoi });
  }

  const kq = await sequelize.transaction(async (t) => {
    // Khoá từng dòng tồn rồi mới tính chênh lệch (cùng kiểu khoá với F5.0) — phiếu xuất chen vào giữa không làm sai số điều chỉnh
    const tang = [];
    const giam = [];
    for (const { hangHoa, thucTe } of hopLe) {
      const [tk] = await sequelize.query('SELECT soLuong FROM dbo.TonKho WITH (UPDLOCK, HOLDLOCK) WHERE hangHoaId = :id',
        { replacements: { id: hangHoa.id }, type: QueryTypes.SELECT, transaction: t });
      const lech = Math.round((thucTe - Number(tk?.soLuong ?? 0)) * 10000) / 10000;
      if (lech > 0) tang.push({ hangHoaId: hangHoa.id, soLuong: lech });
      else if (lech < 0) giam.push({ hangHoaId: hangHoa.id, soLuong: -lech });
    }
    const chung = { nguoiThucHienId: req.user.id, ghiChu: `Kiểm kê: ${ghiChu}`, dienGiai: `Kiểm kê: ${ghiChu}` };
    const phieuNhap = tang.length ? await lapPhieuKhoHeThong({ ...chung, loaiPhieu: 'NHAP_KHAC', cacDong: tang }, t) : null;
    const phieuXuat = giam.length ? await lapPhieuKhoHeThong({ ...chung, loaiPhieu: 'XUAT_KHAC', cacDong: giam }, t) : null;
    return { soTang: tang.length, soGiam: giam.length, khongDoi: hopLe.length - tang.length - giam.length, phieuNhap, phieuXuat };
  });

  const cacPhieu = [kq.phieuNhap?.maPhieu, kq.phieuXuat?.maPhieu].filter(Boolean);
  res.json({
    message: cacPhieu.length
      ? `Đã điều chỉnh ${kq.soTang + kq.soGiam} mã (tăng ${kq.soTang}, giảm ${kq.soGiam}) — phiếu ${cacPhieu.join(', ')}.`
      : 'Số thực tế trùng với tồn trên hệ thống — không có gì để điều chỉnh.',
    soTang: kq.soTang, soGiam: kq.soGiam, khongDoi: kq.khongDoi,
    phieuNhap: kq.phieuNhap?.maPhieu ?? null, phieuXuat: kq.phieuXuat?.maPhieu ?? null,
  });
};
