// F5.0 · ghiBienDongKho() — điểm ghi kho DUY NHẤT của hệ thống (SRS D8, Bước 5 F5.0).
// Mọi luồng động tới tồn kho (phiếu nhập / xuất, hoàn tất phiếu đề nghị, kết luận QC hàng trả lại) đều gọi hàm này,
// nên số lượng, giá trị tồn và thẻ kho luôn đi cùng nhau. Bản gốc có HAI đường ghi kho riêng — sửa một quên một là lệch.
//
// Luôn chạy BÊN TRONG transaction của người gọi: lỗi ở bất kỳ dòng nào → người gọi rollback cả phiếu.
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { TheKho, PhieuNhapXuat, PhieuNhapXuatChiTiet } from '../models/NhapXuatTon.js';
import { LoiNghiepVu } from '../utils/loi.js';
import { sinhMa } from '../utils/sinhMa.js';
import { tinhGiaVon, r2, r4 } from './giaVon.js';

// → { dongTheKho, hangHoa: { maHangHoa, tenHangHoa, donViTinh } }
//   donGiaXuat > 0: xuất ĐẢO theo đơn giá chỉ định (huỷ phiếu nhập, v7) — chặn nếu giá trị tồn không đủ trả đúng giá trị đó
export async function ghiBienDongKho({
  hangHoaId, soLuong, laNhap, loaiTon = 'THUONG', donGiaNhap = 0, donGiaXuat = 0,
  phieuId, nguoiThucHienId, phieuThamChieu = '', dienGiai = '', ngayGiaoDich = new Date(),
}, transaction) {
  if (!transaction) throw new Error('ghiBienDongKho phải chạy trong một transaction');
  if (!(soLuong > 0)) throw new LoiNghiepVu(400, 'Số lượng phải lớn hơn 0');
  const tuyChon = (replacements) => ({ replacements, type: QueryTypes.SELECT, transaction });

  const [hh] = await sequelize.query(
    'SELECT maHangHoa, tenHangHoa, donViTinh FROM dbo.HangHoa WHERE Id = :id', tuyChon({ id: hangHoaId }));
  if (!hh) throw new LoiNghiepVu(400, `Không tìm thấy hàng hoá ID ${hangHoaId}`);

  // 1. Đọc dòng tồn và GIỮ KHOÁ tới hết transaction (SRS D7):
  //    UPDLOCK  — transaction khác muốn đọc-để-ghi dòng này phải CHỜ → hai phiếu xuất cùng lúc không cùng thấy một "tồn trước";
  //    HOLDLOCK — khoá cả KHOẢNG khoá khi dòng CHƯA tồn tại → hai người nhập lần đầu cùng lúc không tạo trùng dòng tồn.
  let [tk] = await sequelize.query(
    `SELECT Id AS id, soLuong, donGiaBinhQuan, giaTriTon, soLuongCachLy, giaTriCachLy
     FROM dbo.TonKho WITH (UPDLOCK, HOLDLOCK) WHERE hangHoaId = :id`, tuyChon({ id: hangHoaId }));
  if (!tk) {
    [tk] = await sequelize.query(
      `INSERT dbo.TonKho (hangHoaId) OUTPUT INSERTED.Id AS id, INSERTED.soLuong, INSERTED.donGiaBinhQuan,
         INSERTED.giaTriTon, INSERTED.soLuongCachLy, INSERTED.giaTriCachLy VALUES (:id)`, tuyChon({ id: hangHoaId }));
  }

  // 2. Lấy đúng ô tồn: thường hay cách ly. Ô cách ly không lưu đơn giá riêng → suy ra từ giá trị / số lượng,
  //    và KHÔNG pha vào giá bình quân của ô thường (hàng lỗi giữ nguyên giá lúc nhập vào cách ly).
  const cachLy = loaiTon === 'CACH_LY';
  const tonTruoc = cachLy ? tk.soLuongCachLy : tk.soLuong;
  const giaTriTruoc = cachLy ? tk.giaTriCachLy : tk.giaTriTon;
  const donGiaTruoc = cachLy ? (tonTruoc > 0 ? r4(giaTriTruoc / tonTruoc) : 0) : tk.donGiaBinhQuan;

  // 3. Xuất quá tồn → ném lỗi, người gọi rollback toàn bộ phiếu (US-TK-02 AC3)
  if (!laNhap && tonTruoc < soLuong) {
    throw new LoiNghiepVu(400,
      `Hàng hoá [${hh.maHangHoa}] ${hh.tenHangHoa} không đủ tồn kho${cachLy ? ' cách ly' : ''} (Hiện có: ${tonTruoc}, Cần: ${soLuong})`);
  }

  // 3b. Xuất đảo (huỷ phiếu nhập): lớp an toàn cuối — giá trị tồn phải đủ trả đúng giá trị đã nhập. Người gọi đã chặn trường hợp
  //     có phiếu xuất sau phiếu nhập (US-AD-06 AC4) nên bình thường không bao giờ vào đây; vào được là dữ liệu đã lệch → dừng
  if (!laNhap && donGiaXuat > 0 && giaTriTruoc < r2(soLuong * donGiaXuat) - 0.01) {
    throw new LoiNghiepVu(400,
      `Hàng hoá [${hh.maHangHoa}] ${hh.tenHangHoa}: giá trị tồn (${giaTriTruoc}) không đủ trả lại giá trị đã nhập (${r2(soLuong * donGiaXuat)}) — không huỷ được. Hãy lập phiếu điều chỉnh`);
  }

  // 4. Giá vốn — công thức duy nhất ở services/giaVon.js
  const gv = tinhGiaVon({ laNhap, soLuong, tonTruoc, giaTriTruoc, donGiaBinhQuanTruoc: donGiaTruoc, donGiaNhap, donGiaXuat });

  // 5. Ghi số dư + một dòng thẻ kho. CSDL tự kiểm lần cuối: CK_TonKho_khongAm, CK_TheKho_lienHoan (tồn sau = tồn trước ± SL)
  await sequelize.query(
    cachLy
      ? 'UPDATE dbo.TonKho SET soLuongCachLy = :ton, giaTriCachLy = :giaTri, updatedAt = SYSDATETIME() WHERE Id = :id'
      : 'UPDATE dbo.TonKho SET soLuong = :ton, giaTriTon = :giaTri, donGiaBinhQuan = :donGia, updatedAt = SYSDATETIME() WHERE Id = :id',
    { replacements: { ton: gv.tonSau, giaTri: gv.giaTriSau, donGia: gv.donGiaBinhQuan, id: tk.id }, transaction },
  );
  const dongTheKho = await TheKho.create({
    hangHoaId, phieuId, nguoiThucHienId, ngayGiaoDich, phieuThamChieu, dienGiai,
    loaiGiaoDich: laNhap ? 'NHAP' : 'XUAT',
    loaiTon,
    soLuongGiaoDich: soLuong,
    tonTruoc,
    tonSau: gv.tonSau,
    donGiaVon: gv.donGiaVon,
    thanhTienVon: gv.thanhTienVon,
  }, { transaction });

  return { dongTheKho, hangHoa: hh };
}

// Phiếu kho DO HỆ THỐNG sinh — hoàn tất phiếu đề nghị (F5.5), kết luận QC hàng trả lại (F4.6): phiếu + dòng + ghi kho từng dòng
// qua ghiBienDongKho(), trong transaction của người gọi. Dòng phiếu lưu đơn giá vốn THỰC TẾ lúc ghi (như phiếu lập tay F5.1).
//   cacDong: [{ hangHoaId, soLuong, loaiTon = 'THUONG', donGiaNhap }]
// GIAI_PHONG_CACH_LY (F4.6, QC kết luận hàng trả lại đạt): mỗi dòng là HAI biến động — xuất ô cách ly rồi nhập ô thường đúng bằng giá vừa
// xuất ra (giá đang nằm trong cách ly = giá lúc xuất gốc); giá trị đi từ ô này sang ô kia, tổng giá trị tồn của mặt hàng không đổi.
export async function lapPhieuKhoHeThong({
  loaiPhieu, cacDong, nguoiThucHienId, phieuThamChieu, ghiChu = null, doiTac = null, toSanXuatId = null, dienGiai = '',
}, transaction) {
  const chuyenO = loaiPhieu === 'GIAI_PHONG_CACH_LY';
  const laNhap = loaiPhieu.startsWith('NHAP');
  const phieu = await PhieuNhapXuat.create({
    maPhieu: await sinhMa(chuyenO ? 'PCL' : laNhap ? 'PN' : 'PX', transaction),
    loaiPhieu, nguoiThucHienId, phieuThamChieu, ghiChu, doiTac, toSanXuatId,
    trangThai: 'HOAN_THANH',
  }, { transaction });
  const chung = { phieuId: phieu.id, nguoiThucHienId, phieuThamChieu: phieu.maPhieu, dienGiai };
  for (const { hangHoaId, soLuong, loaiTon = 'THUONG', donGiaNhap = 0 } of cacDong) {
    const { dongTheKho } = await ghiBienDongKho({
      ...chung, hangHoaId, soLuong, laNhap: chuyenO ? false : laNhap, loaiTon: chuyenO ? 'CACH_LY' : loaiTon, donGiaNhap,
    }, transaction);
    if (chuyenO) {
      await ghiBienDongKho({ ...chung, hangHoaId, soLuong, laNhap: true, loaiTon: 'THUONG', donGiaNhap: dongTheKho.donGiaVon }, transaction);
    }
    await PhieuNhapXuatChiTiet.create({ phieuId: phieu.id, hangHoaId, soLuong, donGia: dongTheKho.donGiaVon }, { transaction });
  }
  return phieu;
}
