// Ghi biến động tồn kho cho MỘT dòng hàng — dùng chung cho các luồng TỰ SINH phiếu kho:
//   • hoàn tất phiếu đề nghị (phieuDeNghiController)
//   • kết luận QC hàng SX trả lại (utils/hangTraLai.js)
// (phieuNhapXuatController.createPhieu vẫn tự ghi — chỉ động vào tồn THƯỜNG.)
//
// Mỗi mặt hàng có 2 ô tồn trong cùng một bản ghi TonKho:
//   THUONG  — soLuong / giaTriTon / donGiaBinhQuan  → xuất được, tính vào tồn khả dụng
//   CACH_LY — soLuongCachLy / giaTriCachLy          → hàng lỗi chờ QC, KHÔNG xuất được
// Ô cách ly giữ nguyên giá trị theo đơn giá lúc nhập vào, không pha vào giá bình quân tồn thường.

import TonKho from '../models/TonKho.js';
import HangHoa from '../models/HangHoa.js';
import PhieuNhapXuat from '../models/PhieuNhapXuat.js';
import { tinhGiaVon } from './giaVon.js';

const r4 = (n) => Math.round(n * 10000) / 10000;

const loi = (msg) => {
  const e = new Error(msg);
  e.loiNghiepVu = true;
  return e;
};

// Trả về { hh, dongTheKho } — dongTheKho chưa có phieu/dienGiai/nguoiThucHien, người gọi tự bổ sung rồi insert.
export const ghiBienDongKho = async ({
  session,
  hangHoaId,
  soLuong,
  isNhap,
  loaiTon = 'THUONG',
  donGiaNhap,
  viTri = 'Kho Tổng',
}) => {
  const hh = await HangHoa.findById(hangHoaId).session(session);
  if (!hh) throw loi(`Không tìm thấy hàng hoá ID ${hangHoaId}`);

  const cachLy = loaiTon === 'CACH_LY';
  const tk = await TonKho.findOne({ hangHoa: hangHoaId }).session(session);

  const tonTruoc = tk ? Number(cachLy ? tk.soLuongCachLy : tk.soLuong) || 0 : 0;
  const giaTriTruoc = tk ? Number(cachLy ? tk.giaTriCachLy : tk.giaTriTon) || 0 : 0;
  // Ô cách ly không lưu đơn giá riêng — suy ra từ giá trị / số lượng
  const donGiaTruoc = cachLy
    ? (tonTruoc > 0 ? r4(giaTriTruoc / tonTruoc) : 0)
    : (tk ? Number(tk.donGiaBinhQuan) || 0 : 0);

  if (!isNhap && tonTruoc < soLuong) {
    throw loi(
      `Hàng [${hh.maHangHoa}] ${hh.tenHangHoa} không đủ tồn${cachLy ? ' cách ly' : ''} (Hiện có: ${tonTruoc}, Cần: ${soLuong})`
    );
  }

  const tonSau = tonTruoc + (isNhap ? soLuong : -soLuong);
  if (tonSau < 0) throw loi(`Tồn kho âm cho mã [${hh.maHangHoa}] ${hh.tenHangHoa}`);

  // Nhập vào cách ly mà không có đơn giá → lấy bình quân tồn thường, tránh ghi giá trị 0
  let giaNhap = Number(donGiaNhap) > 0 ? Number(donGiaNhap) : undefined;
  if (!giaNhap && cachLy && tk) giaNhap = Number(tk.donGiaBinhQuan) || undefined;

  const { donGiaVon, thanhTienVon, giaTriTon: giaTriSau, donGiaBinhQuan } = tinhGiaVon({
    isNhap,
    tonSau,
    giaTriTruoc,
    donGiaBinhQuanTruoc: donGiaTruoc,
    soLuong,
    donGiaNhap: giaNhap,
  });

  if (tk) {
    if (cachLy) {
      tk.soLuongCachLy = tonSau;
      tk.giaTriCachLy = giaTriSau;
    } else {
      tk.soLuong = tonSau;
      tk.giaTriTon = giaTriSau;
      tk.donGiaBinhQuan = donGiaBinhQuan;
    }
    await tk.save({ session });
  } else {
    await TonKho.create([{
      hangHoa: hangHoaId,
      soLuong: cachLy ? 0 : tonSau,
      giaTriTon: cachLy ? 0 : giaTriSau,
      donGiaBinhQuan: cachLy ? 0 : donGiaBinhQuan,
      soLuongCachLy: cachLy ? tonSau : 0,
      giaTriCachLy: cachLy ? giaTriSau : 0,
      viTri,
    }], { session });
  }

  return {
    hh,
    dongTheKho: {
      hangHoa: hangHoaId,
      loaiGiaoDich: isNhap ? 'NHAP' : 'XUAT',
      loaiTon,
      soLuongGiaoDich: soLuong,
      tonTruoc,
      tonSau,
      donGiaVon,
      thanhTienVon,
    },
  };
};

// Mã phiếu kho: PN-xxxx (nhập), PX-xxxx (xuất), PCL-xxxx (giải phóng cách ly → tồn thường)
export const sinhMaPhieuNX = async (loaiPhieu, session) => {
  if (loaiPhieu === 'GIAI_PHONG_CACH_LY') {
    const n = await PhieuNhapXuat.countDocuments({ loaiPhieu }).session(session);
    return `PCL-${String(n + 1).padStart(4, '0')}`;
  }
  const isNhap = loaiPhieu.startsWith('NHAP');
  const n = await PhieuNhapXuat.countDocuments({
    loaiPhieu: { $regex: isNhap ? '^NHAP' : '^XUAT' },
  }).session(session);
  return `${isNhap ? 'PN' : 'PX'}-${String(n + 1).padStart(4, '0')}`;
};
