// Hạn mức và theo dõi vòng hàng NVL trả lại — SRS Bước 5 F5.2 (bước 3–4), F5.5 (bước 3), F5.6; dùng lại ở F4.6.
//   còn trả được  = đã xuất (phiếu XUAT_NVL gốc) − Σ trả lại
//   còn xuất bù   = đã trả (phiếu TRA_LAI_SX)    − Σ xuất bù            ← KHÔNG chờ QC (US-TK-05 AC2)
//   chờ QC        = đã trả − Σ (đạt + huỷ + trả NCC) của phiếu QC đã kết luận ("sửa lại" không trừ — cùng nguyên tắc MOD-4)
// Lúc LẬP / SỬA / DUYỆT: Σ tính cả phiếu đã hoàn tất lẫn phiếu đang chờ (trừ phiếu bị từ chối) — chặn sớm.
// Lúc HOÀN TẤT: chỉ tính phiếu ĐÃ hoàn tất — "hoàn tất trước được trước" (US-TK-05 AC6). Tính cả phiếu đang chờ ở bước này thì
// hai phiếu cộng lại vượt hạn mức sẽ chặn lẫn nhau, không phiếu nào hoàn tất được (bản gốc bị như vậy).
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import PhieuDeNghi from '../models/PhieuDeNghi.js';
import { KET_LUAN_QC } from '../models/SanXuatQC.js';
import { r4 } from './giaVon.js';
import { LoiNghiepVu } from '../utils/loi.js';

const SL_THUC = 'CASE WHEN ct.thucXuat > 0 THEN ct.thucXuat ELSE ct.slCan END';
const chon = (sql, replacements, transaction) => sequelize.query(sql, { replacements, type: QueryTypes.SELECT, transaction });

// Khoá dòng phiếu tới hết transaction — hai thao tác trên cùng phiếu (hoặc cùng phiếu gốc) phải đi lần lượt
export async function khoaPhieu(phieuId, transaction) {
  const [p] = await chon('SELECT Id FROM dbo.PhieuDeNghi WITH (UPDLOCK, HOLDLOCK) WHERE Id = :id', { id: phieuId }, transaction);
  return Boolean(p);
}

// Số lượng theo mặt hàng của MỘT phiếu (dòng trùng mã gộp lại), giữ mã / tên / ĐVT đã chụp trên phiếu
const theoHangCuaPhieu = (phieuId, transaction) => chon(`
  SELECT ct.hangHoaId, MIN(ct.maHang) AS maHang, MIN(ct.tenHang) AS tenHang, MIN(ct.dvt) AS dvt, SUM(${SL_THUC}) AS soLuong
  FROM dbo.PhieuDeNghi_ChiTiet ct WHERE ct.phieuId = :p AND ct.hangHoaId IS NOT NULL
  GROUP BY ct.hangHoaId ORDER BY MIN(ct.Id)`, { p: phieuId }, transaction);

// Các phiếu nối vào một phiếu (trả lại của phiếu xuất / xuất bù của phiếu trả lại), trừ phiếu bị từ chối
async function phieuNoiVao(cot, idGoc, loaiPhieu, boQuaPhieuId, transaction) {
  const dieuKien = `p.${cot} = :goc AND p.loaiPhieu = :loai AND p.trangThai <> 'TU_CHOI' AND p.Id <> :boQua`;
  const thamSo = { goc: idGoc, loai: loaiPhieu, boQua: boQuaPhieuId || 0 };
  // Tuần tự, không Promise.all: trong transaction mọi câu lệnh đi chung MỘT kết nối
  const tong = await chon(`SELECT ct.hangHoaId,
            SUM(CASE WHEN p.trangThai = 'HOAN_THANH' THEN ${SL_THUC} ELSE 0 END) AS daXong,
            SUM(CASE WHEN p.trangThai <> 'HOAN_THANH' THEN ${SL_THUC} ELSE 0 END) AS dangCho
          FROM dbo.PhieuDeNghi_ChiTiet ct JOIN dbo.PhieuDeNghi p ON p.Id = ct.phieuId
          WHERE ${dieuKien} GROUP BY ct.hangHoaId`, thamSo, transaction);
  const ds = await chon(`SELECT p.Id AS id, p.maPhieu, p.loaiPhieu, p.trangThai, p.ngay, SUM(${SL_THUC}) AS tongSoLuong
          FROM dbo.PhieuDeNghi p JOIN dbo.PhieuDeNghi_ChiTiet ct ON ct.phieuId = p.Id
          WHERE ${dieuKien} GROUP BY p.Id, p.maPhieu, p.loaiPhieu, p.trangThai, p.ngay ORDER BY p.Id`, thamSo, transaction);
  return { tong: new Map(tong.map((t) => [t.hangHoaId, t])), ds };
}

// F5.6 — phiếu XUẤT NVL: đã xuất / đã trả / đang trả / còn trả được, theo mặt hàng
export async function theoDoiPhieuXuat(goc, { boQuaPhieuId, transaction } = {}) {
  const hang = await theoHangCuaPhieu(goc.id, transaction);
  const { tong, ds } = await phieuNoiVao('phieuXuatGocId', goc.id, 'TRA_LAI_SX', boQuaPhieuId, transaction);
  const daXuatKho = goc.trangThai === 'HOAN_THANH';
  const theoHang = hang.map(({ soLuong, ...h }) => {
    const { daXong = 0, dangCho = 0 } = tong.get(h.hangHoaId) || {};
    return { ...h, daXuat: soLuong, daTra: daXong, dangTra: dangCho, conTraDuoc: daXuatKho ? Math.max(0, r4(soLuong - daXong - dangCho)) : 0 };
  });
  return { theoHang, phieuTraLai: ds };
}

// F5.6 — phiếu TRẢ LẠI: đã trả / xuất bù / QC đạt – huỷ – trả NCC / chờ QC / còn bù được, theo mặt hàng
export async function theoDoiPhieuTraLai(tl, { boQuaPhieuId, boQuaQCId, transaction } = {}) {
  const hang = await theoHangCuaPhieu(tl.id, transaction);
  const { tong, ds } = await phieuNoiVao('phieuTraLaiId', tl.id, 'XUAT_NVL', boQuaPhieuId, transaction);
  const qc = await chon(`SELECT ct.hangHoaId, SUM(ct.soLuongDat) AS dat, SUM(ct.soLuongHuy) AS huy, SUM(ct.soLuongTraNCC) AS traNCC
          FROM dbo.QC_ChiTiet ct JOIN dbo.KiemTraChatLuong qc ON qc.Id = ct.kiemTraId
          WHERE qc.phieuDeNghiId = :tl AND qc.loaiKiemDinh = 'HANG_TRA_LAI' AND qc.ketQua IN (:ketLuan) AND qc.Id <> :boQua
          GROUP BY ct.hangHoaId`, { tl: tl.id, ketLuan: KET_LUAN_QC, boQua: boQuaQCId || 0 }, transaction);
  const theoQC = new Map(qc.map((q) => [q.hangHoaId, q]));
  const daVaoCachLy = tl.trangThai === 'HOAN_THANH'; // chưa hoàn tất thì hàng chưa vào cách ly → chưa có gì để QC hay xuất bù
  const theoHang = hang.map(({ soLuong, ...h }) => {
    const { daXong = 0, dangCho = 0 } = tong.get(h.hangHoaId) || {};
    const { dat = 0, huy = 0, traNCC = 0 } = theoQC.get(h.hangHoaId) || {};
    return {
      ...h, daTra: soLuong, daXuatBu: daXong, dangXuatBu: dangCho, qcDat: dat, qcHuy: huy, qcTraNCC: traNCC,
      choQC: daVaoCachLy ? Math.max(0, r4(soLuong - dat - huy - traNCC)) : 0,
      conXuatBu: daVaoCachLy ? Math.max(0, r4(soLuong - daXong - dangCho)) : 0,
    };
  });
  return { theoHang, phieuXuatBu: ds };
}

// Gộp số lượng theo mặt hàng của các dòng sắp ghi
function gopTheoHang(cacDong) {
  const m = new Map();
  for (const d of cacDong) m.set(d.hangHoaId, { ...d, soLuong: r4((m.get(d.hangHoaId)?.soLuong || 0) + d.soLuong) });
  return [...m.values()];
}

// F5.2 bước 3–4 / F5.3 / F5.5 bước 3 — kiểm phiếu trả lại & phiếu xuất bù theo hạn mức. Không phải 2 loại đó thì bỏ qua.
//   cacDong: [{ hangHoaId, maHang, tenHang, soLuong }] · chiTinhDaHoanTat: true khi gọi từ bước hoàn tất
export async function kiemHanMuc({ loaiPhieu, phieuXuatGocId, phieuTraLaiId, cacDong, boQuaPhieuId, chiTinhDaHoanTat = false }, transaction) {
  if (phieuXuatGocId && loaiPhieu !== 'TRA_LAI_SX') throw new LoiNghiepVu(400, 'Chỉ phiếu trả lại mới chọn phiếu xuất gốc');
  if (phieuTraLaiId && loaiPhieu !== 'XUAT_NVL') throw new LoiNghiepVu(400, 'Chỉ phiếu xuất NVL mới xuất bù cho phiếu trả lại');

  if (loaiPhieu === 'TRA_LAI_SX') {
    const goc = await PhieuDeNghi.findByPk(phieuXuatGocId, { transaction });
    if (!goc || goc.loaiPhieu !== 'XUAT_NVL') throw new LoiNghiepVu(400, 'Phiếu xuất gốc phải là phiếu Xuất NVL');
    if (goc.trangThai !== 'HOAN_THANH') throw new LoiNghiepVu(400, `Phiếu ${goc.maPhieu} chưa hoàn tất xuất kho — chưa có hàng để trả lại`);
    const { theoHang } = await theoDoiPhieuXuat(goc, { boQuaPhieuId, transaction });
    const hanMuc = new Map(theoHang.map((t) => [t.hangHoaId, t]));
    for (const d of gopTheoHang(cacDong)) {
      const t = hanMuc.get(d.hangHoaId);
      if (!t) throw new LoiNghiepVu(400, `[${d.maHang}] ${d.tenHang} không có trong phiếu ${goc.maPhieu}`);
      const daTinh = r4(t.daTra + (chiTinhDaHoanTat ? 0 : t.dangTra));
      const con = Math.max(0, r4(t.daXuat - daTinh));
      if (d.soLuong > con) {
        throw new LoiNghiepVu(400, `[${d.maHang}] ${d.tenHang}: trả ${d.soLuong} vượt số còn trả được ${con} (đã xuất ${t.daXuat}, đã/đang trả ${daTinh})`);
      }
    }
    return goc;
  }

  if (loaiPhieu === 'XUAT_NVL' && phieuTraLaiId) {
    const tl = await PhieuDeNghi.findByPk(phieuTraLaiId, { transaction });
    if (!tl || tl.loaiPhieu !== 'TRA_LAI_SX') throw new LoiNghiepVu(400, 'Phiếu xuất bù phải gắn với phiếu Trả lại sản xuất');
    if (tl.trangThai !== 'HOAN_THANH') throw new LoiNghiepVu(400, `Phiếu ${tl.maPhieu} chưa hoàn tất nhập hàng trả lại — chưa xuất bù được`);
    const { theoHang } = await theoDoiPhieuTraLai(tl, { boQuaPhieuId, transaction });
    const hanMuc = new Map(theoHang.map((t) => [t.hangHoaId, t]));
    for (const d of gopTheoHang(cacDong)) {
      const t = hanMuc.get(d.hangHoaId);
      if (!t) throw new LoiNghiepVu(400, `[${d.maHang}] ${d.tenHang} không có trong phiếu ${tl.maPhieu}`);
      const daTinh = r4(t.daXuatBu + (chiTinhDaHoanTat ? 0 : t.dangXuatBu));
      const con = Math.max(0, r4(t.daTra - daTinh));
      if (d.soLuong > con) {
        throw new LoiNghiepVu(400, `[${d.maHang}] ${d.tenHang}: xuất bù ${d.soLuong} vượt số còn bù được ${con} (đã trả ${t.daTra}, đã/đang bù ${daTinh})`);
      }
    }
    return tl;
  }
  return null;
}

// Giá nhập hàng trả lại vào cách ly = giá vốn LÚC XUẤT ở phiếu gốc (US-TK-05 AC1), bình quân theo mặt hàng nếu xuất nhiều dòng.
// Phiếu kho sinh ra khi hoàn tất phiếu gốc mang phieuThamChieu = mã phiếu đề nghị (do chính hệ thống ghi — F5.5) → tìm theo đó.
export async function giaXuatGoc(maPhieuGoc, transaction) {
  const dong = await chon(`
    SELECT ct.hangHoaId, SUM(ct.soLuong * ct.donGia) / NULLIF(SUM(ct.soLuong), 0) AS donGia
    FROM dbo.PhieuNhapXuat_ChiTiet ct JOIN dbo.PhieuNhapXuat p ON p.Id = ct.phieuId
    WHERE p.phieuThamChieu = :ma AND p.loaiPhieu = 'XUAT_SAN_XUAT'
    GROUP BY ct.hangHoaId`, { ma: maPhieuGoc }, transaction);
  return new Map(dong.map((d) => [d.hangHoaId, r4(Number(d.donGia) || 0)]));
}
