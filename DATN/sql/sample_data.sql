/* ============================================================
   QLSX Xưởng GT — Dữ liệu mẫu (chạy lại được nhiều lần)
   Chạy SAU schema.sql + bom_mrp.sql:
     sqlcmd -S .\SQLEXPRESS -E -C -f 65001 -d QLSX_XuongGT -i sample_data.sql
   ------------------------------------------------------------
   Trích & ĐƠN GIẢN HOÁ từ dữ liệu thật (lưng ghế composite bọc simili, BOM 2 cấp).
   Mã có "DEMO" là mặt hàng bịa thêm để minh hoạ. Đơn giá, tồn kho, hao hụt là số
   minh hoạ — KHÔNG phải số liệu thật của xưởng.

   Kịch bản minh hoạ tồn khả dụng:
     KH-DEMO-01 (ĐÃ DUYỆT) : 100 lưng ghế 90  → cần Keo Polyester 100 × 4 × 1,02 = 408 kg
     KH-DEMO-02 (ĐANG LẬP) :  60 lưng ghế 135 → cần Keo Polyester  60 × 3        = 180 kg
     Tồn keo = 500 kg → mỗi KH riêng lẻ đều "đủ", nhưng cả hai cần 588 kg.
     So với tồn KHẢ DỤNG (500 − 408 = 92) thì KH-DEMO-02 phải mua thêm 88 kg.
   ============================================================ */

SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;   -- bắt buộc: bảng DinhMucBOM có filtered index (sqlcmd mặc định OFF)
SET ANSI_NULLS ON;
SET XACT_ABORT ON;
BEGIN TRAN;

/* ---------- Xoá dữ liệu cũ (ngược chiều khoá ngoại) ---------- */
DELETE dbo.QC_PhieuKhoSinhRa;   DELETE dbo.QC_ChiTiet;        DELETE dbo.KiemTraChatLuong;
DELETE dbo.PhieuDeNghi_ChiTiet;
-- Phiếu trả lại BẮT BUỘC có phiếu gốc (CK_PDN_traLaiBatBuoc) → không đặt phieuXuatGocId = NULL được:
-- gỡ liên kết xuất bù, xoá phiếu trả lại trước, rồi mới xoá phần còn lại (lỗi lộ ra khi CSDL chính có phiếu trả lại — MOD-5)
UPDATE dbo.PhieuDeNghi SET phieuTraLaiId = NULL WHERE phieuTraLaiId IS NOT NULL;
DELETE dbo.PhieuDeNghi WHERE phieuXuatGocId IS NOT NULL;
DELETE dbo.PhieuDeNghi;
DELETE dbo.TheKho;              DELETE dbo.TonKho;
DELETE dbo.PhieuNhapXuat_ChiTiet; DELETE dbo.PhieuNhapXuat;
DELETE dbo.LenhSX_SanPham;      DELETE dbo.LenhSanXuat;
DELETE dbo.KHSX_NhuCau;         DELETE dbo.KHSX_VatTu;          DELETE dbo.KHSX_ThanhPham;    DELETE dbo.KeHoachSanXuat;
DELETE dbo.DinhMucBOM_ChiTiet;  DELETE dbo.DinhMucBOM;
-- S4: HangHoa trỏ tới ToSanXuat (FK_HangHoa_To) → xoá hàng hoá TRƯỚC tổ (lỗi lộ ra khi nạp lại mẫu vào CSDL chính đã có dữ liệu)
-- v6: NguoiDung cũng trỏ tới ToSanXuat (tổ của tổ trưởng) → xoá người dùng trước tổ
DELETE dbo.CauHinhHeThong;      DELETE dbo.HangHoa;           DELETE dbo.NguoiDung;
DELETE dbo.ToSanXuat;           DELETE dbo.DoiTac;            DELETE dbo.Kho;

/* ---------- Người dùng — 5 tài khoản demo, mỗi vai trò một (tổ trưởng chèn sau khi có tổ, xem dưới) ----------
   Mật khẩu demo của cả 5 tài khoản: Demo@2026  (hash bcrypt, salt 10 — giống cách backend băm).
   CHỈ dùng trên máy dev / CSDL kiểm thử; triển khai thật thì Quản trị đổi mật khẩu ngay (US-CH-02). */
SET IDENTITY_INSERT dbo.NguoiDung ON;
INSERT dbo.NguoiDung (Id, maNhanVien, hoTen, email, matKhau, vaiTro) VALUES
 (1, 'NV001', N'Quản trị hệ thống', 'admin@demo.local',   '$2b$10$WtMe65F2NMTShEQfxIoJQ.UPmH/ccvErFr2.5BHy2lQcldBJuW9DS', 'ADMIN'),
 (2, 'NV002', N'Thủ kho Dĩ An',     'thukho@demo.local',  '$2b$10$WtMe65F2NMTShEQfxIoJQ.UPmH/ccvErFr2.5BHy2lQcldBJuW9DS', 'THU_KHO'),
 (3, 'NV003', N'Quản đốc xưởng',    'quandoc@demo.local', '$2b$10$WtMe65F2NMTShEQfxIoJQ.UPmH/ccvErFr2.5BHy2lQcldBJuW9DS', 'QUAN_DOC'),
 (4, 'NV004', N'Nhân viên QC',      'qc@demo.local',      '$2b$10$WtMe65F2NMTShEQfxIoJQ.UPmH/ccvErFr2.5BHy2lQcldBJuW9DS', 'QA_QC');
SET IDENTITY_INSERT dbo.NguoiDung OFF;

INSERT dbo.CauHinhHeThong (nguoiCapNhat) VALUES (1);   -- Id mặc định = 1, tên công ty mặc định

/* ---------- Danh mục ---------- */
INSERT dbo.Kho (maKho, tenKho) VALUES ('KHO-DA', N'Kho Dĩ An Bình Dương');
INSERT dbo.ToSanXuat (maTo, tenTo) VALUES ('TO-COMP', N'Tổ Composite'), ('TO-MAY', N'Tổ May bọc');
-- S4 (schema v5): tổ là khoá ngoại. Lấy Id theo mã — IDENTITY không quay lại sau DELETE, chạy lại file thì Id đổi
DECLARE @toComp INT = (SELECT Id FROM dbo.ToSanXuat WHERE maTo = 'TO-COMP'),
        @toMay  INT = (SELECT Id FROM dbo.ToSanXuat WHERE maTo = 'TO-MAY');

-- Q3 (v6): tổ trưởng phải gắn tổ (CK_NguoiDung_toTruong) → chèn sau khi đã có tổ
SET IDENTITY_INSERT dbo.NguoiDung ON;
INSERT dbo.NguoiDung (Id, maNhanVien, hoTen, email, matKhau, vaiTro, toSanXuatId) VALUES
 (5, 'NV005', N'Tổ trưởng May bọc', 'totruong@demo.local', '$2b$10$WtMe65F2NMTShEQfxIoJQ.UPmH/ccvErFr2.5BHy2lQcldBJuW9DS', 'TO_TRUONG', @toMay);
SET IDENTITY_INSERT dbo.NguoiDung OFF;
INSERT dbo.DoiTac (maDoiTac, tenDoiTac, loaiDoiTac) VALUES ('NCC-DEMO', N'Nhà cung cấp hoá chất (mẫu)', 'NCC');

SET IDENTITY_INSERT dbo.HangHoa ON;
INSERT dbo.HangHoa (Id, maHangHoa, tenHangHoa, loaiHangHoa, donViTinh, toSanXuatId, tonToiThieu) VALUES
 -- Thành phẩm
 ( 1, 'GT01-10004', N'Lưng ghế 90 dày simili màu Vàng',                 'THANH_PHAM',     N'Cái', @toMay,  0),
 ( 2, 'GT01-10014', N'Lưng ghế 135 mỏng size lớn đứng simili màu nho',  'THANH_PHAM',     N'Cái', @toMay,  0),
 -- Bán thành phẩm (phôi composite)
 ( 3, 'GT03-50001', N'Phôi Ghế 90 dày',                                 'BAN_THANH_PHAM', N'Cái', @toComp, 0),
 ( 4, 'GT03-DEMO2', N'Phôi Ghế 135 mỏng (mẫu)',                         'BAN_THANH_PHAM', N'Cái', @toComp, 0),
 -- Nguyên vật liệu
 ( 5, 'GT05-50001', N'Keo Polyester',                                   'VAT_TU', N'kg',  NULL, 100),
 ( 6, 'GT05-50002', N'Chất xúc tác Butanox M50',                        'VAT_TU', N'kg',  NULL, 2),
 ( 7, 'GT05-50003', N'Gel coat trong (LB 9888)',                        'VAT_TU', N'kg',  NULL, 50),
 ( 8, 'GT05-50013', N'Sợi thủy tinh ER13-240-180',                      'VAT_TU', N'kg',  NULL, 50),
 ( 9, 'GT05-20009', N'Simili màu vàng',                                 'VAT_TU', N'Met', NULL, 50),
 (10, 'GT05-DEMO1', N'Simili màu nho (mẫu)',                            'VAT_TU', N'Met', NULL, 50),
 (11, 'GT05-10010', N'Mouse 8ly',                                       'VAT_TU', N'm2',  NULL, 20),
 (12, 'GT05-30023', N'Chỉ may số 3 - Vàng',                             'VAT_TU', N'Met', NULL, 1000),
 (13, 'GT05-60010', N'Vít 3 phân',                                      'VAT_TU', N'Cái', NULL, 500),
 (14, 'GT05-70039', N'Logo simily 135',                                 'VAT_TU', N'Cái', NULL, 50);
SET IDENTITY_INSERT dbo.HangHoa OFF;

/* ---------- Định mức BOM (2 cấp) ---------- */
SET IDENTITY_INSERT dbo.DinhMucBOM ON;
INSERT dbo.DinhMucBOM (Id, thanhPhamId) VALUES (1, 1), (2, 3), (3, 2), (4, 4);
SET IDENTITY_INSERT dbo.DinhMucBOM OFF;

INSERT dbo.DinhMucBOM_ChiTiet (bomId, vatTuId, soLuong, haoHut_PhanTram) VALUES
 -- BOM 1: Lưng ghế 90 vàng
 (1,  3,  1,    0),   -- Phôi Ghế 90 dày
 (1,  9,  1.17, 0),   -- Simili vàng (Met)
 (1, 11,  0.67, 0),   -- Mouse 8ly (m2)
 (1, 12, 45,    0),   -- Chỉ may (Met)
 (1, 13,  7,    0),   -- Vít
 (1, 14,  1,    0),   -- Logo
 -- BOM 2: Phôi Ghế 90 dày
 (2,  5,  4,    2),   -- Keo Polyester — hao hụt 2% (minh hoạ)
 (2,  6,  0.05, 0),
 (2,  7,  1.8,  0),
 (2,  8,  3,    0),
 -- BOM 3: Lưng ghế 135 nho
 (3,  4,  1,    0),   -- Phôi Ghế 135 mỏng
 (3, 10,  1.4,  0),
 (3, 11,  0.8,  0),
 (3, 13,  7,    0),
 (3, 14,  1,    0),
 -- BOM 4: Phôi Ghế 135 mỏng
 (4,  5,  3,    0),
 (4,  6,  0.04, 0),
 (4,  7,  1.5,  0),
 (4,  8,  2.5,  0);

/* ---------- Tồn đầu kỳ: 1 phiếu NHAP_MUA → TonKho + TheKho khớp nhau ---------- */
SET IDENTITY_INSERT dbo.PhieuNhapXuat ON;
INSERT dbo.PhieuNhapXuat (Id, maPhieu, loaiPhieu, nguoiThucHien, ngayThucHien, doiTac, ghiChu)
VALUES (1, 'PN-DEMO-0001', 'NHAP_MUA', 2, '2026-10-01T08:00:00', N'Nhà cung cấp hoá chất (mẫu)', N'Tồn đầu kỳ (mẫu)');
SET IDENTITY_INSERT dbo.PhieuNhapXuat OFF;

DECLARE @TonDau TABLE (hangHoaId INT, soLuong DECIMAL(18,4), donGia DECIMAL(18,4));
INSERT @TonDau VALUES
 ( 5,  500,  52000),   -- Keo Polyester
 ( 6,   10, 180000),
 ( 7,  250,  95000),
 ( 8,  400,  38000),
 ( 9,  150,  45000),
 (10,   40,  47000),
 (11,  100,  21000),
 (12, 9000,     80),
 (13, 2000,    150),
 (14,  120,   6500);

INSERT dbo.PhieuNhapXuat_ChiTiet (phieuId, hangHoaId, soLuong, donGia)
SELECT 1, hangHoaId, soLuong, donGia FROM @TonDau;

INSERT dbo.TonKho (hangHoaId, soLuong, donGiaBinhQuan, giaTriTon)
SELECT hangHoaId, soLuong, donGia, ROUND(soLuong * donGia, 2) FROM @TonDau;

INSERT dbo.TheKho (hangHoaId, phieuId, loaiGiaoDich, soLuongGiaoDich, tonTruoc, tonSau,
                   donGiaVon, thanhTienVon, dienGiai, nguoiThucHien, ngayGiaoDich)
SELECT hangHoaId, 1, 'NHAP', soLuong, 0, soLuong, donGia, ROUND(soLuong * donGia, 2),
       N'Tồn đầu kỳ (mẫu)', 2, '2026-10-01T08:00:00'
FROM @TonDau;

/* ---------- Kế hoạch 1: ĐÃ DUYỆT → vật tư của nó là "đã cam kết" ---------- */
SET IDENTITY_INSERT dbo.KeHoachSanXuat ON;
INSERT dbo.KeHoachSanXuat (Id, maKeHoach, toSanXuatId, ngayLap, nguoiLap, nguoiDuyet, ngayDuyet, trangThai) VALUES
 (1, 'KH-DEMO-01', @toMay, '2026-10-02T09:00:00', 3, 1, '2026-10-02T15:00:00', 'DA_DUYET'),
 (2, 'KH-DEMO-02', @toMay, '2026-10-05T09:00:00', 3, NULL, NULL,                 'DANG_LAP');
SET IDENTITY_INSERT dbo.KeHoachSanXuat OFF;

INSERT dbo.KHSX_ThanhPham (keHoachId, thanhPhamId, soLuongSanXuat) VALUES (1, 1, 100), (2, 2, 60);

DECLARE @ds1 dbo.DanhSachSanXuat;
INSERT @ds1 SELECT thanhPhamId, soLuongSanXuat FROM dbo.KHSX_ThanhPham WHERE keHoachId = 1;

-- Bảng HIỂN THỊ của KH1: người lập xem ở chế độ "chỉ cấp 1" → chỉ có PHÔI, KHÔNG có keo
-- (đúng tình huống gây lỗi cũ: nếu cộng bảng này thì keo dùng làm phôi không bị giữ chỗ)
INSERT dbo.KHSX_VatTu (keHoachId, vatTuId, tongCanThiet, tonKhoHienTai, daCamKet, tonKhaDung, canMuaThem)
SELECT 1, vatTuId, tongCanThiet, tonVatLy, daCamKet, tonKhaDung, canMuaThem
FROM dbo.fn_NhuCauVatTu(@ds1, 1, 1);

-- Nhu cầu HAI CẤP do hệ thống tự bóc tách — nguồn tính "đã cam kết"
INSERT dbo.KHSX_NhuCau (keHoachId, cap, vatTuId, tongCanThiet)
SELECT 1, c.cap, bt.vatTuId, dbo.fn_LamTronTheoDVT(bt.tongCanThiet, hh.donViTinh)
FROM (VALUES (CAST(1 AS BIT), N'CAP_1'), (CAST(0 AS BIT), N'NVL_GOC')) c(chiCapMot, cap)
CROSS APPLY dbo.fn_BocTachBOM(@ds1, c.chiCapMot) bt
JOIN dbo.HangHoa hh ON hh.Id = bt.vatTuId;

COMMIT;
PRINT N'Đã nạp dữ liệu mẫu.';
GO
