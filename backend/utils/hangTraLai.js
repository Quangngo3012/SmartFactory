// Vòng xử lý hàng lỗi SX trả lại kho.
//
//   PDNX (Xuất NVL) ──► SX phát hiện lỗi ──► PDTL (Trả lại, gắn phieuXuatGoc)
//                                              │ hoàn tất → NHAP_TRA_LAI vào tồn CÁCH LY
//                                              │            theo đơn giá lúc xuất gốc
//                        ┌─────────────────────┤
//                        ▼                     ▼
//   PDNX xuất bù (gắn phieuTraLai)     QC HANG_TRA_LAI kết luận từng phần:
//   tối đa = số đã trả                   đạt     → GIAI_PHONG_CACH_LY (về tồn thường)
//                                        sửa lại → vẫn nằm cách ly, kiểm lại phiếu sau
//                                        trả NCC → XUAT_TRA_NCC
//                                        huỷ     → XUAT_HUY
//
// Chống đếm trùng giống vòng QC lệnh SX: "sửa lại" là trạng thái tạm, chỉ đạt / huỷ / trả NCC
// mới trừ khỏi phần chờ xử lý. Nên kiểm lại nhiều lần qua nhiều phiếu QC vẫn khớp.

import PhieuDeNghi from '../models/PhieuDeNghi.js';
import PhieuNhapXuat from '../models/PhieuNhapXuat.js';
import TheKho from '../models/TheKho.js';
import KiemTraChatLuong from '../models/KiemTraChatLuong.js';
import DoiTac from '../models/DoiTac.js';
import { ghiBienDongKho, sinhMaPhieuNX } from './khoService.js';

export const DA_KET_LUAN = ['DAT', 'KHONG_DAT', 'DUYET_MOT_PHAN'];
const EPS = 1e-9;
const r4 = (n) => Math.round(n * 10000) / 10000;

export const loiNghiepVu = (msg) => {
  const e = new Error(msg);
  e.loiNghiepVu = true;
  return e;
};

// Số lượng thực của một dòng phiếu đề nghị — cùng quy tắc với hoàn tất phiếu
export const slThuc = (row) =>
  Number(row?.thucXuat) > 0 ? Number(row.thucXuat) : Number(row?.slCan) || 0;

const idCua = (v) => (v && v._id ? String(v._id) : v ? String(v) : null);
const voiSession = (q, session) => (session ? q.session(session) : q);

// Gom số lượng theo mã hàng, giữ thông tin hiển thị của dòng đầu tiên
const gomTheoHang = (rows) => {
  const m = new Map();
  for (const r of rows || []) {
    const id = idCua(r.hangHoa);
    if (!id) continue;
    if (!m.has(id)) m.set(id, { hangHoa: id, maHang: r.maHang || '', tenHang: r.tenHang || '', dvt: r.dvt || '', soLuong: 0 });
    m.get(id).soLuong += slThuc(r);
  }
  return m;
};

const tomTatPhieu = (p) => ({
  _id: p._id,
  maPhieu: p.maPhieu,
  loaiPhieu: p.loaiPhieu,
  trangThai: p.trangThai,
  ngay: p.ngay,
  tongSoLuong: (p.danhSachHang || []).reduce((s, r) => s + slThuc(r), 0),
});

// ── Phiếu XUẤT NVL: đã xuất bao nhiêu, đã/đang trả lại bao nhiêu ────────────
export const tinhTheoDoiPhieuXuat = async (phieuXuat, { session, boQuaPhieuId } = {}) => {
  const filter = { loaiPhieu: 'TRA_LAI_SX', phieuXuatGoc: phieuXuat._id, trangThai: { $ne: 'TU_CHOI' } };
  if (boQuaPhieuId) filter._id = { $ne: boQuaPhieuId };
  const dsTraLai = await voiSession(PhieuDeNghi.find(filter).sort({ createdAt: 1 }), session);

  const theoHang = new Map();
  for (const [id, r] of gomTheoHang(phieuXuat.danhSachHang)) {
    theoHang.set(id, { ...r, daXuat: r.soLuong, daTra: 0, dangTra: 0 });
  }
  for (const tl of dsTraLai) {
    for (const [id, r] of gomTheoHang(tl.danhSachHang)) {
      const t = theoHang.get(id);
      if (!t) continue;
      if (tl.trangThai === 'HOAN_THANH') t.daTra += r.soLuong;
      else t.dangTra += r.soLuong;
    }
  }
  for (const t of theoHang.values()) {
    delete t.soLuong;
    t.conTraDuoc = phieuXuat.trangThai === 'HOAN_THANH' ? Math.max(0, r4(t.daXuat - t.daTra - t.dangTra)) : 0;
  }
  return { theoHang: [...theoHang.values()], phieuTraLai: dsTraLai.map(tomTatPhieu) };
};

// ── Phiếu TRẢ LẠI: đã xuất bù bao nhiêu, QC đã kết luận bao nhiêu ───────────
export const tinhTheoDoiPhieuTraLai = async (phieuTL, { session, boQuaPhieuId, boQuaQCId } = {}) => {
  const fXuatBu = { loaiPhieu: 'XUAT_NVL', phieuTraLai: phieuTL._id, trangThai: { $ne: 'TU_CHOI' } };
  if (boQuaPhieuId) fXuatBu._id = { $ne: boQuaPhieuId };
  const fQC = { loaiKiemDinh: 'HANG_TRA_LAI', phieuDeNghi: phieuTL._id, ketQua: { $in: DA_KET_LUAN } };
  if (boQuaQCId) fQC._id = { $ne: boQuaQCId };

  const dsXuatBu = await voiSession(PhieuDeNghi.find(fXuatBu).sort({ createdAt: 1 }), session);
  const dsQC = await voiSession(KiemTraChatLuong.find(fQC).sort({ createdAt: 1 }), session);

  const theoHang = new Map();
  for (const [id, r] of gomTheoHang(phieuTL.danhSachHang)) {
    theoHang.set(id, { ...r, daTra: r.soLuong, daXuatBu: 0, dangXuatBu: 0, qcDat: 0, qcHuy: 0, qcTraNCC: 0 });
  }
  for (const xb of dsXuatBu) {
    for (const [id, r] of gomTheoHang(xb.danhSachHang)) {
      const t = theoHang.get(id);
      if (!t) continue;
      if (xb.trangThai === 'HOAN_THANH') t.daXuatBu += r.soLuong;
      else t.dangXuatBu += r.soLuong;
    }
  }
  for (const qc of dsQC) {
    for (const d of qc.danhSachKiemTra || []) {
      const t = theoHang.get(idCua(d.hangHoa));
      if (!t) continue;
      t.qcDat += Number(d.soLuongDat) || 0;
      t.qcHuy += Number(d.soLuongHuy) || 0;
      t.qcTraNCC += Number(d.soLuongTraNCC) || 0;
    }
  }

  // Chưa hoàn tất thì hàng chưa vào cách ly → chưa có gì để QC hay xuất bù
  const daNhapCachLy = phieuTL.trangThai === 'HOAN_THANH';
  for (const t of theoHang.values()) {
    delete t.soLuong;
    t.choQC = daNhapCachLy ? Math.max(0, r4(t.daTra - t.qcDat - t.qcHuy - t.qcTraNCC)) : 0;
    t.conXuatBu = daNhapCachLy ? Math.max(0, r4(t.daTra - t.daXuatBu - t.dangXuatBu)) : 0;
  }

  return { theoHang: [...theoHang.values()], phieuXuatBu: dsXuatBu.map(tomTatPhieu) };
};

// Mỗi mã hàng trong danhSachHang phải có trong phiếu liên kết và không vượt hạn mức
const kiemTraDongTheoHanMuc = (danhSachHang, theoHang, truongHanMuc, maPhieuLienKet, thongBaoVuot) => {
  const hanMuc = new Map(theoHang.map((t) => [String(t.hangHoa), t]));
  for (const r of danhSachHang || []) {
    if (!r.hangHoa) throw loiNghiepVu(`Dòng "${r.tenHang || r.maHang || '?'}" chưa chọn hàng hoá`);
    if (!(slThuc(r) > 0)) throw loiNghiepVu(`Dòng [${r.maHang || '?'}] ${r.tenHang || ''}: số lượng phải lớn hơn 0`);
  }
  for (const [id, r] of gomTheoHang(danhSachHang)) {
    const t = hanMuc.get(id);
    if (!t) throw loiNghiepVu(`[${r.maHang}] ${r.tenHang} không có trong phiếu ${maPhieuLienKet}`);
    if (r.soLuong - t[truongHanMuc] > EPS) throw loiNghiepVu(thongBaoVuot(t, r.soLuong));
  }
};

// Kiểm tra liên kết của phiếu đề nghị khi tạo / sửa / duyệt / hoàn tất.
// Trả về { phieuXuatGoc, phieuTraLai } đã chuẩn hoá (ObjectId hoặc null).
export const kiemTraLienKetTraLai = async ({
  session, loaiPhieu, phieuXuatGoc, phieuTraLai, danhSachHang, boQuaPhieuId,
}) => {
  if (loaiPhieu === 'TRA_LAI_SX') {
    if (!phieuXuatGoc) throw loiNghiepVu('Phiếu trả lại phải chọn phiếu xuất NVL gốc');
    const goc = await voiSession(PhieuDeNghi.findById(idCua(phieuXuatGoc)), session);
    if (!goc || goc.loaiPhieu !== 'XUAT_NVL') throw loiNghiepVu('Phiếu gốc không hợp lệ — phải là phiếu Xuất NVL');
    if (goc.trangThai !== 'HOAN_THANH') {
      throw loiNghiepVu(`Phiếu ${goc.maPhieu} chưa hoàn tất xuất kho — chưa có hàng để trả lại`);
    }
    const { theoHang } = await tinhTheoDoiPhieuXuat(goc, { session, boQuaPhieuId });
    kiemTraDongTheoHanMuc(danhSachHang, theoHang, 'conTraDuoc', goc.maPhieu, (t, sl) =>
      `[${t.maHang}] ${t.tenHang}: trả ${sl} vượt số còn trả được ${t.conTraDuoc} ` +
      `(đã xuất ${t.daXuat}, đã/đang trả ${r4(t.daTra + t.dangTra)})`
    );
    return { phieuXuatGoc: goc._id, phieuTraLai: null };
  }

  if (loaiPhieu === 'XUAT_NVL' && phieuTraLai) {
    const tl = await voiSession(PhieuDeNghi.findById(idCua(phieuTraLai)), session);
    if (!tl || tl.loaiPhieu !== 'TRA_LAI_SX') throw loiNghiepVu('Phiếu trả lại được xuất bù không hợp lệ');
    if (tl.trangThai !== 'HOAN_THANH') {
      throw loiNghiepVu(`Phiếu ${tl.maPhieu} chưa hoàn tất nhập hàng trả lại — chưa xuất bù được`);
    }
    const { theoHang } = await tinhTheoDoiPhieuTraLai(tl, { session, boQuaPhieuId });
    kiemTraDongTheoHanMuc(danhSachHang, theoHang, 'conXuatBu', tl.maPhieu, (t, sl) =>
      `[${t.maHang}] ${t.tenHang}: xuất bù ${sl} vượt số còn bù được ${t.conXuatBu} ` +
      `(đã trả ${t.daTra}, đã/đang bù ${r4(t.daXuatBu + t.dangXuatBu)})`
    );
    return { phieuXuatGoc: null, phieuTraLai: tl._id };
  }

  return { phieuXuatGoc: null, phieuTraLai: null };
};

// Đơn giá vốn của từng mã hàng lúc xuất theo phiếu gốc — hàng trả lại nhập về đúng giá này,
// không dùng bình quân hiện tại (tránh lệch giá thành khi giá đã đổi giữa lúc xuất và lúc trả)
export const layDonGiaXuatGoc = async (phieuXuatGocId, session) => {
  const goc = await voiSession(PhieuDeNghi.findById(phieuXuatGocId).select('maPhieu'), session);
  if (!goc) return {};
  const dsNX = await voiSession(
    PhieuNhapXuat.find({ phieuThamChieu: goc.maPhieu, loaiPhieu: 'XUAT_SAN_XUAT' }).select('_id'),
    session
  );
  if (!dsNX.length) return {};
  const dong = await voiSession(
    TheKho.find({ phieu: { $in: dsNX.map((p) => p._id) }, loaiGiaoDich: 'XUAT' }).select('hangHoa soLuongGiaoDich thanhTienVon'),
    session
  );
  const gom = {};
  for (const d of dong) {
    const k = String(d.hangHoa);
    if (!gom[k]) gom[k] = { sl: 0, tien: 0 };
    gom[k].sl += Number(d.soLuongGiaoDich) || 0;
    gom[k].tien += Number(d.thanhTienVon) || 0;
  }
  const kq = {};
  for (const [k, v] of Object.entries(gom)) kq[k] = v.sl > 0 ? r4(v.tien / v.sl) : 0;
  return kq;
};

// ── QC HANG_TRA_LAI ─────────────────────────────────────────────────────────
// Kiểm tra phiếu QC trước khi lưu. Trả về { phieuTL, ncc }.
export const kiemTraPhieuQCHangTraLai = async ({ session, phieuQC }) => {
  if (!phieuQC.phieuDeNghi) throw loiNghiepVu('Phiếu xử lý hàng trả lại phải chọn phiếu trả lại (PDTL)');
  const phieuTL = await voiSession(PhieuDeNghi.findById(idCua(phieuQC.phieuDeNghi)), session);
  if (!phieuTL || phieuTL.loaiPhieu !== 'TRA_LAI_SX') throw loiNghiepVu('Phiếu trả lại không hợp lệ');
  if (phieuTL.trangThai !== 'HOAN_THANH') {
    throw loiNghiepVu(`Phiếu ${phieuTL.maPhieu} chưa hoàn tất — hàng chưa vào khu cách ly`);
  }

  const { theoHang } = await tinhTheoDoiPhieuTraLai(phieuTL, { session, boQuaQCId: phieuQC._id });
  const hanMuc = new Map(theoHang.map((t) => [String(t.hangHoa), t]));
  const tongKiem = new Map();
  for (const d of phieuQC.danhSachKiemTra || []) {
    const id = idCua(d.hangHoa);
    const t = hanMuc.get(id);
    if (!t) throw loiNghiepVu(`Có mặt hàng không nằm trong phiếu trả lại ${phieuTL.maPhieu}`);
    tongKiem.set(id, (tongKiem.get(id) || 0) + (Number(d.soLuongKiemTra) || 0));
  }
  for (const [id, sl] of tongKiem) {
    const t = hanMuc.get(id);
    if (sl - t.choQC > EPS) {
      throw loiNghiepVu(`[${t.maHang}] ${t.tenHang}: kiểm ${sl} vượt số đang chờ xử lý ${t.choQC}`);
    }
  }

  const coTraNCC = (phieuQC.danhSachKiemTra || []).some((d) => Number(d.soLuongTraNCC) > 0);
  let ncc = null;
  if (phieuQC.nhaCungCap) {
    ncc = await voiSession(DoiTac.findById(idCua(phieuQC.nhaCungCap)), session);
    if (!ncc) throw loiNghiepVu('Không tìm thấy nhà cung cấp');
  }
  if (coTraNCC && !ncc) throw loiNghiepVu('Có hàng trả nhà cung cấp — phải chọn nhà cung cấp');

  return { phieuTL, ncc };
};

// Sinh phiếu kho cho kết luận QC: đạt → về tồn thường, huỷ → xuất huỷ, trả NCC → xuất trả NCC.
// Sửa lại không sinh phiếu (hàng vẫn nằm cách ly). Trả về mảng _id PhieuNhapXuat đã tạo.
export const ghiKhoKetLuanQC = async ({ session, phieuQC, phieuTL, ncc, userId }) => {
  const NHOM = [
    { loaiPhieu: 'GIAI_PHONG_CACH_LY', truong: 'soLuongDat', dienGiai: 'QC đạt — chuyển từ cách ly về tồn thường' },
    { loaiPhieu: 'XUAT_HUY', truong: 'soLuongHuy', dienGiai: 'QC kết luận huỷ hàng lỗi' },
    { loaiPhieu: 'XUAT_TRA_NCC', truong: 'soLuongTraNCC', dienGiai: 'QC kết luận trả nhà cung cấp' },
  ];

  const phieuIds = [];
  const theKho = [];
  const ngay = new Date();

  for (const nhom of NHOM) {
    const dong = (phieuQC.danhSachKiemTra || []).filter((d) => Number(d[nhom.truong]) > 0);
    if (!dong.length) continue;

    const phieuNX = new PhieuNhapXuat({
      maPhieu: await sinhMaPhieuNX(nhom.loaiPhieu, session),
      loaiPhieu: nhom.loaiPhieu,
      nguoiThucHien: userId,
      phieuThamChieu: phieuTL.maPhieu,
      doiTac: nhom.loaiPhieu === 'XUAT_TRA_NCC' ? ncc?.tenDoiTac || '' : phieuTL.boPhan || '',
      danhSachHang: [],
      trangThai: 'HOAN_THANH',
      ghiChu: `Tự sinh từ kết luận QC ${phieuQC.maKiemTra} (phiếu trả lại ${phieuTL.maPhieu})`,
    });

    const chung = {
      phieu: phieuNX._id,
      phieuThamChieu: phieuTL.maPhieu,
      nguoiThucHien: userId,
      ngayGiaoDich: ngay,
      dienGiai: `${nhom.dienGiai} (${phieuQC.maKiemTra})`,
    };

    for (const d of dong) {
      const soLuong = Number(d[nhom.truong]);
      const hangHoaId = idCua(d.hangHoa);
      const ra = await ghiBienDongKho({ session, hangHoaId, soLuong, isNhap: false, loaiTon: 'CACH_LY' });
      theKho.push({ ...ra.dongTheKho, ...chung });

      if (nhom.loaiPhieu === 'GIAI_PHONG_CACH_LY') {
        const vao = await ghiBienDongKho({
          session, hangHoaId, soLuong, isNhap: true, loaiTon: 'THUONG', donGiaNhap: ra.dongTheKho.donGiaVon,
        });
        theKho.push({ ...vao.dongTheKho, ...chung });
      }

      phieuNX.danhSachHang.push({ hangHoa: hangHoaId, soLuong, donGia: ra.dongTheKho.donGiaVon });
    }

    await phieuNX.save({ session });
    phieuIds.push(phieuNX._id);
  }

  if (theKho.length) await TheKho.insertMany(theKho, { session });
  return phieuIds;
};
