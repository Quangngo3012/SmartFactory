/* ============================================================
   QLSX Xưởng GT — Schema CSDL quan hệ (SQL Server / T-SQL)
   Chuyển từ 14 collection MongoDB → 23 bảng quan hệ chuẩn hoá.
   Chạy trên: SQL Server 2017+ (SSMS / Azure Data Studio / sqlcmd)

     sqlcmd -S .\SQLEXPRESS -E -C -f 65001 -d QLSX_XuongGT -i schema.sql

   (-f 65001 bắt buộc: file UTF-8, có giá trị mặc định tiếng Việt)
   ------------------------------------------------------------
   Phiên bản 2 (2026-10-05) — đối chiếu lại với các file trong backend/models:
     + timestamps createdAt/updatedAt (khớp mặc định Sequelize)
     + HangHoa: donViMua, kieuQuyDoi, heSoQuyDoi (quy đổi đơn vị mua)
     + PhieuNhapXuat: ngayThucHien, phieuThamChieu, toSanXuat, doiTac, trangThai
       + chi tiết: soLuongMua, donViMua, donGiaMua, quyCachLo
     + KiemTraChatLuong: ghiChu + bảng nối QC_PhieuKhoSinhRa
     + KHSX_NhuCau: nhu cầu 2 cấp để tính "đã cam kết" đúng cấp (sửa lỗi 2026-10-05)
     + Đơn giá DECIMAL(18,4) (giaVon.js làm tròn đơn giá 4 số lẻ, tiền 2 số lẻ)
     + CHECK cho các quy tắc nghiệp vụ kiểm được trên 1 dòng (xem mục 9 DATABASE.md)
   Phiên bản 3 (2026-10-18) — theo đặc tả Bước 5 (B5-module-ipo.md mục 8):
     + S1: SEQUENCE sinh mã chứng từ (bảng DanhMucMa + sp_SinhMa + sp_DongBoSequence)
           thay cách "đếm số bản ghi + 1" của bản MongoDB (xoá 1 bản ghi → trùng mã)
     + S2: PhieuDeNghi_ChiTiet.donGia — phiếu đề nghị nhập NVL mang giá mua thật
     + S3: kiểm vòng lặp BOM khi lưu → hàm dbo.fn_VongLapBOM trong bom_mrp.sql
   Phiên bản 4 (2026-10-29): S5 — PhieuNhapXuat.loaiPhieu tách KHAC → NHAP_KHAC / XUAT_KHAC
   Phiên bản 5 (2026-11-02): S4 — tổ sản xuất và kho lưu bằng KHOÁ NGOẠI thay cho chuỗi tên (GVHD / SV chốt):
     + toSanXuatId → ToSanXuat ở HangHoa, KeHoachSanXuat, LenhSanXuat, PhieuNhapXuat, PhieuDeNghi (bộ phận)
     + khoXuatId / khoNhapId → Kho ở PhieuDeNghi
     + CK_PDN_toBatBuoc (xuất NVL / trả lại phải có tổ), CK_PDN_khoNhap (điều chuyển phải có kho nhập khác kho xuất)
     Đổi tên tổ / kho không còn làm "mất dấu" chứng từ cũ; xoá tổ / kho đang dùng bị CSDL chặn.
   Phiên bản 6 (2026-11-02): Q3 — vai trò TỔ TRƯỞNG (lập phiếu đề nghị, xem tiến độ của tổ mình):
     + NguoiDung.vaiTro thêm 'TO_TRUONG'; NguoiDung.toSanXuatId → ToSanXuat (tổ của tổ trưởng)
     + CK_NguoiDung_toTruong: tổ trưởng bắt buộc gắn đúng 1 tổ, vai trò khác không gắn tổ
     + ToSanXuat tạo TRƯỚC NguoiDung (NguoiDung trỏ tới nó)
   Phiên bản 7 (2026-11-04): huỷ phiếu kho lập sai bằng PHIẾU ĐẢO (US-AD-06) — không xoá / sửa phiếu đã ghi sổ:
     + PhieuNhapXuat.loaiPhieu thêm 'XUAT_DAO' (huỷ phiếu nhập) / 'NHAP_DAO' (huỷ phiếu xuất) — chỉ hệ thống sinh
     + PhieuNhapXuat.phieuGocId → PhieuNhapXuat (phiếu bị huỷ); CK_PNX_dao: phiếu đảo PHẢI có phiếu gốc, phiếu thường KHÔNG có;
       CK_PNX_khacGoc: không tự đảo chính mình; UX_PNX_PhieuGoc: mỗi phiếu chỉ bị huỷ MỘT lần
   ------------------------------------------------------------
   Ghi chú chuyển hệ:
     - NVARCHAR  → VARCHAR (MySQL/PostgreSQL nếu dùng utf8)
     - BIT       → BOOLEAN
     - DATETIME2 → TIMESTAMP
     - IDENTITY  → AUTO_INCREMENT (MySQL) / SERIAL (PostgreSQL)
   ============================================================ */

SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO

/* ------------------------------------------------------------
   DROP theo thứ tự ngược (để chạy lại được nhiều lần)
   ------------------------------------------------------------ */
IF OBJECT_ID('dbo.sp_SinhMa','P')             IS NOT NULL DROP PROCEDURE dbo.sp_SinhMa;
IF OBJECT_ID('dbo.sp_DongBoSequence','P')     IS NOT NULL DROP PROCEDURE dbo.sp_DongBoSequence;
IF OBJECT_ID('dbo.DanhMucMa','U')             IS NOT NULL DROP TABLE dbo.DanhMucMa;
DECLARE @xoaSeq NVARCHAR(MAX) = N'';
SELECT @xoaSeq += N'DROP SEQUENCE dbo.' + QUOTENAME(name) + N';' FROM sys.sequences
WHERE schema_id = SCHEMA_ID('dbo') AND name LIKE 'seq[_]%';
EXEC sp_executesql @xoaSeq;
IF OBJECT_ID('dbo.QC_PhieuKhoSinhRa','U')     IS NOT NULL DROP TABLE dbo.QC_PhieuKhoSinhRa;
IF OBJECT_ID('dbo.QC_ChiTiet','U')            IS NOT NULL DROP TABLE dbo.QC_ChiTiet;
IF OBJECT_ID('dbo.KiemTraChatLuong','U')      IS NOT NULL DROP TABLE dbo.KiemTraChatLuong;
IF OBJECT_ID('dbo.PhieuDeNghi_ChiTiet','U')   IS NOT NULL DROP TABLE dbo.PhieuDeNghi_ChiTiet;
IF OBJECT_ID('dbo.PhieuDeNghi','U')           IS NOT NULL DROP TABLE dbo.PhieuDeNghi;
IF OBJECT_ID('dbo.TheKho','U')                IS NOT NULL DROP TABLE dbo.TheKho;
IF OBJECT_ID('dbo.TonKho','U')                IS NOT NULL DROP TABLE dbo.TonKho;
IF OBJECT_ID('dbo.PhieuNhapXuat_ChiTiet','U') IS NOT NULL DROP TABLE dbo.PhieuNhapXuat_ChiTiet;
IF OBJECT_ID('dbo.PhieuNhapXuat','U')         IS NOT NULL DROP TABLE dbo.PhieuNhapXuat;
IF OBJECT_ID('dbo.LenhSX_SanPham','U')        IS NOT NULL DROP TABLE dbo.LenhSX_SanPham;
IF OBJECT_ID('dbo.LenhSanXuat','U')           IS NOT NULL DROP TABLE dbo.LenhSanXuat;
IF OBJECT_ID('dbo.KHSX_NhuCau','U')           IS NOT NULL DROP TABLE dbo.KHSX_NhuCau;
IF OBJECT_ID('dbo.KHSX_VatTu','U')            IS NOT NULL DROP TABLE dbo.KHSX_VatTu;
IF OBJECT_ID('dbo.KHSX_ThanhPham','U')        IS NOT NULL DROP TABLE dbo.KHSX_ThanhPham;
IF OBJECT_ID('dbo.KeHoachSanXuat','U')        IS NOT NULL DROP TABLE dbo.KeHoachSanXuat;
IF OBJECT_ID('dbo.DinhMucBOM_ChiTiet','U')    IS NOT NULL DROP TABLE dbo.DinhMucBOM_ChiTiet;
IF OBJECT_ID('dbo.DinhMucBOM','U')            IS NOT NULL DROP TABLE dbo.DinhMucBOM;
IF OBJECT_ID('dbo.CauHinhHeThong','U')        IS NOT NULL DROP TABLE dbo.CauHinhHeThong;
IF OBJECT_ID('dbo.HangHoa','U')               IS NOT NULL DROP TABLE dbo.HangHoa;
IF OBJECT_ID('dbo.DoiTac','U')                IS NOT NULL DROP TABLE dbo.DoiTac;
IF OBJECT_ID('dbo.Kho','U')                   IS NOT NULL DROP TABLE dbo.Kho;
IF OBJECT_ID('dbo.NguoiDung','U')             IS NOT NULL DROP TABLE dbo.NguoiDung;
IF OBJECT_ID('dbo.ToSanXuat','U')             IS NOT NULL DROP TABLE dbo.ToSanXuat;
GO

/* ============================================================
   1. DANH MỤC
   ============================================================ */

-- Tạo trước NguoiDung: tài khoản tổ trưởng trỏ tới tổ của mình (v6)
CREATE TABLE dbo.ToSanXuat (
    Id        INT IDENTITY(1,1) PRIMARY KEY,
    maTo      NVARCHAR(20)  NOT NULL CONSTRAINT UQ_ToSX_ma UNIQUE,
    tenTo     NVARCHAR(150) NOT NULL,
    moTa      NVARCHAR(255) NULL,
    trangThai BIT           NOT NULL CONSTRAINT DF_ToSX_tt DEFAULT 1,
    createdAt DATETIME2 NOT NULL CONSTRAINT DF_ToSX_c DEFAULT SYSDATETIME(),
    updatedAt DATETIME2 NOT NULL CONSTRAINT DF_ToSX_u DEFAULT SYSDATETIME()
);
GO

CREATE TABLE dbo.NguoiDung (
    Id          INT IDENTITY(1,1) PRIMARY KEY,
    maNhanVien  NVARCHAR(20)  NOT NULL CONSTRAINT UQ_NguoiDung_ma    UNIQUE,
    hoTen       NVARCHAR(100) NOT NULL,
    email       NVARCHAR(100) NOT NULL CONSTRAINT UQ_NguoiDung_email UNIQUE,
    matKhau     NVARCHAR(255) NOT NULL,                 -- bcrypt hash (60 ký tự)
    vaiTro      NVARCHAR(20)  NOT NULL CONSTRAINT DF_NguoiDung_vaiTro DEFAULT 'THU_KHO'
        CONSTRAINT CK_NguoiDung_vaiTro CHECK (vaiTro IN ('ADMIN','THU_KHO','QUAN_DOC','QA_QC','TO_TRUONG')),
    toSanXuatId INT NULL CONSTRAINT FK_NguoiDung_To FOREIGN KEY REFERENCES dbo.ToSanXuat(Id),  -- tổ của tổ trưởng — v6
    trangThai   NVARCHAR(20)  NOT NULL CONSTRAINT DF_NguoiDung_trangThai DEFAULT 'HoatDong'
        CONSTRAINT CK_NguoiDung_trangThai CHECK (trangThai IN ('HoatDong','TamKhoa')),
    createdAt   DATETIME2 NOT NULL CONSTRAINT DF_NguoiDung_c DEFAULT SYSDATETIME(),
    updatedAt   DATETIME2 NOT NULL CONSTRAINT DF_NguoiDung_u DEFAULT SYSDATETIME(),
    CONSTRAINT CK_NguoiDung_toTruong CHECK ((vaiTro = 'TO_TRUONG' AND toSanXuatId IS NOT NULL)
                                         OR (vaiTro <> 'TO_TRUONG' AND toSanXuatId IS NULL))
);
GO

CREATE TABLE dbo.Kho (
    Id        INT IDENTITY(1,1) PRIMARY KEY,
    maKho     NVARCHAR(20)  NOT NULL CONSTRAINT UQ_Kho_ma UNIQUE,   -- ứng dụng tự UPPER
    tenKho    NVARCHAR(150) NOT NULL,
    diaChi    NVARCHAR(255) NOT NULL CONSTRAINT DF_Kho_diaChi DEFAULT '',
    moTa      NVARCHAR(255) NOT NULL CONSTRAINT DF_Kho_moTa   DEFAULT '',
    trangThai BIT           NOT NULL CONSTRAINT DF_Kho_tt     DEFAULT 1,
    createdAt DATETIME2 NOT NULL CONSTRAINT DF_Kho_c DEFAULT SYSDATETIME(),
    updatedAt DATETIME2 NOT NULL CONSTRAINT DF_Kho_u DEFAULT SYSDATETIME()
);
GO

CREATE TABLE dbo.DoiTac (
    Id          INT IDENTITY(1,1) PRIMARY KEY,
    maDoiTac    NVARCHAR(50)  NOT NULL CONSTRAINT UQ_DoiTac_ma UNIQUE,
    tenDoiTac   NVARCHAR(200) NOT NULL,
    loaiDoiTac  NVARCHAR(20)  NOT NULL
        CONSTRAINT CK_DoiTac_loai CHECK (loaiDoiTac IN ('NCC','DAI_LY','KHACH_LE')),
    soDienThoai NVARCHAR(30)  NULL,
    diaChi      NVARCHAR(255) NULL,
    email       NVARCHAR(100) NULL,
    ghiChu      NVARCHAR(500) NULL,
    trangThai   BIT           NOT NULL CONSTRAINT DF_DoiTac_tt DEFAULT 1,
    createdAt   DATETIME2 NOT NULL CONSTRAINT DF_DoiTac_c DEFAULT SYSDATETIME(),
    updatedAt   DATETIME2 NOT NULL CONSTRAINT DF_DoiTac_u DEFAULT SYSDATETIME()
);
GO

CREATE TABLE dbo.HangHoa (
    Id          INT IDENTITY(1,1) PRIMARY KEY,
    maHangHoa   NVARCHAR(50)  NOT NULL CONSTRAINT UQ_HangHoa_ma UNIQUE,
    tenHangHoa  NVARCHAR(300) NOT NULL,
    loaiHangHoa NVARCHAR(20)  NOT NULL
        CONSTRAINT CK_HangHoa_loai CHECK (loaiHangHoa IN ('VAT_TU','BAN_THANH_PHAM','THANH_PHAM')),
    donViTinh   NVARCHAR(30)  NOT NULL,                 -- đơn vị TỒN KHO (đơn vị cơ sở)
    quyCach     NVARCHAR(300) NOT NULL CONSTRAINT DF_HangHoa_quyCach DEFAULT '',
    toSanXuatId INT NULL                                               -- tuỳ chọn — S4
        CONSTRAINT FK_HangHoa_To FOREIGN KEY REFERENCES dbo.ToSanXuat(Id),
    tonToiThieu DECIMAL(18,4) NOT NULL CONSTRAINT DF_HangHoa_tonTT   DEFAULT 0
        CONSTRAINT CK_HangHoa_tonTT CHECK (tonToiThieu >= 0),
    giaVon      DECIMAL(18,4) NOT NULL CONSTRAINT DF_HangHoa_giaVon  DEFAULT 0   -- giá vốn ĐỊNH MỨC
        CONSTRAINT CK_HangHoa_giaVon CHECK (giaVon >= 0),
    -- Quy đổi đơn vị mua → đơn vị tồn (vd: mua theo Cuộn, tồn theo Met)
    donViMua    NVARCHAR(30)  NOT NULL CONSTRAINT DF_HangHoa_dvMua   DEFAULT '',
    kieuQuyDoi  NVARCHAR(20)  NOT NULL CONSTRAINT DF_HangHoa_kieuQD  DEFAULT 'KHONG'
        CONSTRAINT CK_HangHoa_kieuQD CHECK (kieuQuyDoi IN ('KHONG','CO_DINH','BIEN_THIEN')),
    heSoQuyDoi  DECIMAL(18,4) NOT NULL CONSTRAINT DF_HangHoa_heSo    DEFAULT 0   -- chỉ dùng khi CO_DINH
        CONSTRAINT CK_HangHoa_heSo CHECK (heSoQuyDoi >= 0),
    createdAt   DATETIME2 NOT NULL CONSTRAINT DF_HangHoa_c DEFAULT SYSDATETIME(),
    updatedAt   DATETIME2 NOT NULL CONSTRAINT DF_HangHoa_u DEFAULT SYSDATETIME()
);
GO

-- Singleton: Id luôn = 1 → CSDL tự chặn việc có dòng cấu hình thứ hai
CREATE TABLE dbo.CauHinhHeThong (
    Id           INT NOT NULL CONSTRAINT PK_CauHinh PRIMARY KEY
        CONSTRAINT DF_CauHinh_Id DEFAULT 1
        CONSTRAINT CK_CauHinh_singleton CHECK (Id = 1),
    tenCongTy    NVARCHAR(200) NOT NULL CONSTRAINT DF_CauHinh_ten DEFAULT N'CÔNG TY TNHH GIA THÁI',
    maSoThue     NVARCHAR(30)  NOT NULL CONSTRAINT DF_CauHinh_mst DEFAULT '',
    diaChi       NVARCHAR(255) NOT NULL CONSTRAINT DF_CauHinh_dc  DEFAULT '',
    soDienThoai  NVARCHAR(30)  NOT NULL CONSTRAINT DF_CauHinh_sdt DEFAULT '',
    email        NVARCHAR(100) NOT NULL CONSTRAINT DF_CauHinh_em  DEFAULT '',
    website      NVARCHAR(150) NOT NULL CONSTRAINT DF_CauHinh_web DEFAULT '',
    logo         NVARCHAR(MAX) NOT NULL CONSTRAINT DF_CauHinh_logo DEFAULT '',   -- URL hoặc data:image base64
    nguoiCapNhat INT NULL
        CONSTRAINT FK_CauHinh_NguoiDung FOREIGN KEY REFERENCES dbo.NguoiDung(Id),
    createdAt    DATETIME2 NOT NULL CONSTRAINT DF_CauHinh_c DEFAULT SYSDATETIME(),
    updatedAt    DATETIME2 NOT NULL CONSTRAINT DF_CauHinh_u DEFAULT SYSDATETIME()
);
GO

/* ============================================================
   2. ĐỊNH MỨC BOM (mảng danhSachVatTu → bảng con)
   ============================================================ */

CREATE TABLE dbo.DinhMucBOM (
    Id          INT IDENTITY(1,1) PRIMARY KEY,
    thanhPhamId INT NOT NULL
        CONSTRAINT FK_BOM_ThanhPham FOREIGN KEY REFERENCES dbo.HangHoa(Id),
    ngayHieuLuc DATETIME2 NOT NULL CONSTRAINT DF_BOM_ngayHL DEFAULT SYSDATETIME(),
    trangThai   NVARCHAR(20) NOT NULL CONSTRAINT DF_BOM_tt DEFAULT 'DANG_SU_DUNG'
        CONSTRAINT CK_BOM_trangThai CHECK (trangThai IN ('DANG_SU_DUNG','NGUNG_SU_DUNG')),
    createdAt   DATETIME2 NOT NULL CONSTRAINT DF_BOM_c DEFAULT SYSDATETIME(),
    updatedAt   DATETIME2 NOT NULL CONSTRAINT DF_BOM_u DEFAULT SYSDATETIME()
);
GO

CREATE TABLE dbo.DinhMucBOM_ChiTiet (
    Id              INT IDENTITY(1,1) PRIMARY KEY,
    bomId           INT NOT NULL
        CONSTRAINT FK_BOMCT_BOM FOREIGN KEY REFERENCES dbo.DinhMucBOM(Id) ON DELETE CASCADE,
    vatTuId         INT NOT NULL
        CONSTRAINT FK_BOMCT_VatTu FOREIGN KEY REFERENCES dbo.HangHoa(Id),
    soLuong         DECIMAL(18,4) NOT NULL
        CONSTRAINT CK_BOMCT_soLuong CHECK (soLuong > 0),
    haoHut_PhanTram DECIMAL(5,2)  NOT NULL CONSTRAINT DF_BOMCT_haoHut DEFAULT 0
        CONSTRAINT CK_BOMCT_haoHut CHECK (haoHut_PhanTram BETWEEN 0 AND 100)
);
GO

/* ============================================================
   3. KẾ HOẠCH SẢN XUẤT
   ============================================================ */

CREATE TABLE dbo.KeHoachSanXuat (
    Id         INT IDENTITY(1,1) PRIMARY KEY,
    maKeHoach  NVARCHAR(30)  NOT NULL CONSTRAINT UQ_KHSX_ma UNIQUE,
    toSanXuatId INT NOT NULL CONSTRAINT FK_KHSX_To FOREIGN KEY REFERENCES dbo.ToSanXuat(Id),   -- S4
    ngayLap    DATETIME2 NOT NULL CONSTRAINT DF_KHSX_ngayLap DEFAULT SYSDATETIME(),
    nguoiLap   INT NOT NULL CONSTRAINT FK_KHSX_NguoiLap   FOREIGN KEY REFERENCES dbo.NguoiDung(Id),
    nguoiDuyet INT NULL     CONSTRAINT FK_KHSX_NguoiDuyet FOREIGN KEY REFERENCES dbo.NguoiDung(Id),
    ngayDuyet  DATETIME2 NULL,
    trangThai  NVARCHAR(20) NOT NULL CONSTRAINT DF_KHSX_tt DEFAULT 'DANG_LAP'
        CONSTRAINT CK_KHSX_trangThai CHECK (trangThai IN ('DANG_LAP','CHO_DUYET','DA_DUYET','HOAN_THANH','DA_HUY')),
    createdAt  DATETIME2 NOT NULL CONSTRAINT DF_KHSX_c DEFAULT SYSDATETIME(),
    updatedAt  DATETIME2 NOT NULL CONSTRAINT DF_KHSX_u DEFAULT SYSDATETIME()
);
GO

CREATE TABLE dbo.KHSX_ThanhPham (
    Id             INT IDENTITY(1,1) PRIMARY KEY,
    keHoachId      INT NOT NULL
        CONSTRAINT FK_KHSXTP_KH FOREIGN KEY REFERENCES dbo.KeHoachSanXuat(Id) ON DELETE CASCADE,
    thanhPhamId    INT NOT NULL
        CONSTRAINT FK_KHSXTP_HH FOREIGN KEY REFERENCES dbo.HangHoa(Id),
    soLuongSanXuat DECIMAL(18,4) NOT NULL
        CONSTRAINT CK_KHSXTP_sl CHECK (soLuongSanXuat >= 1)
);
GO

-- Bảng HIỂN THỊ: nhu cầu theo chế độ người lập chọn (chỉ cấp 1 HOẶC nổ hết) → KHÔNG dùng tính "đã cam kết"
CREATE TABLE dbo.KHSX_VatTu (   -- SNAPSHOT nhu cầu lúc lập, không bóc tách lại khi BOM đổi
    Id             INT IDENTITY(1,1) PRIMARY KEY,
    keHoachId      INT NOT NULL
        CONSTRAINT FK_KHSXVT_KH FOREIGN KEY REFERENCES dbo.KeHoachSanXuat(Id) ON DELETE CASCADE,
    vatTuId        INT NOT NULL
        CONSTRAINT FK_KHSXVT_HH FOREIGN KEY REFERENCES dbo.HangHoa(Id),
    tongCanThiet   DECIMAL(18,4) NOT NULL,
    tonKhoHienTai  DECIMAL(18,4) NOT NULL,
    daCamKet       DECIMAL(18,4) NOT NULL CONSTRAINT DF_KHSXVT_daCK DEFAULT 0,
    tonKhaDung     DECIMAL(18,4) NOT NULL CONSTRAINT DF_KHSXVT_tonKD DEFAULT 0,   -- có thể âm
    canMuaThem     DECIMAL(18,4) NOT NULL
        CONSTRAINT CK_KHSXVT_canMua CHECK (canMuaThem >= 0)
);
GO

-- Nhu cầu do hệ thống bóc tách ở CẢ HAI cấp mỗi lần lưu KH — nguồn duy nhất để tính "đã cam kết".
-- Lý do: KH "chỉ cấp 1" lưu bán thành phẩm, KH "nổ hết" lưu NVL gốc; cộng lẫn hai cấp thì NVL dùng
-- làm phôi cho KH cấp 1 không bị giữ chỗ → báo đủ trong khi đã bị hứa (DATABASE.md mục 5.4).
CREATE TABLE dbo.KHSX_NhuCau (
    keHoachId    INT NOT NULL
        CONSTRAINT FK_KHSXNC_KH FOREIGN KEY REFERENCES dbo.KeHoachSanXuat(Id) ON DELETE CASCADE,
    cap          NVARCHAR(10) NOT NULL
        CONSTRAINT CK_KHSXNC_cap CHECK (cap IN ('CAP_1','NVL_GOC')),
    vatTuId      INT NOT NULL
        CONSTRAINT FK_KHSXNC_HH FOREIGN KEY REFERENCES dbo.HangHoa(Id),
    tongCanThiet DECIMAL(18,4) NOT NULL
        CONSTRAINT CK_KHSXNC_sl CHECK (tongCanThiet >= 0),
    CONSTRAINT PK_KHSX_NhuCau PRIMARY KEY (keHoachId, cap, vatTuId)
);
GO

/* ============================================================
   4. LỆNH SẢN XUẤT
   ============================================================ */

CREATE TABLE dbo.LenhSanXuat (
    Id            INT IDENTITY(1,1) PRIMARY KEY,
    maLenh        NVARCHAR(30)  NOT NULL CONSTRAINT UQ_Lenh_ma UNIQUE,
    keHoachId     INT NULL
        CONSTRAINT FK_Lenh_KH FOREIGN KEY REFERENCES dbo.KeHoachSanXuat(Id),
    toSanXuatId   INT NOT NULL CONSTRAINT FK_Lenh_To FOREIGN KEY REFERENCES dbo.ToSanXuat(Id),  -- S4
    ngayPhatLenh  DATETIME2 NOT NULL CONSTRAINT DF_Lenh_ngayPL DEFAULT SYSDATETIME(),
    ngayYeuCau    DATETIME2 NULL,
    nguoiPhatLenh INT NOT NULL CONSTRAINT FK_Lenh_Nguoi FOREIGN KEY REFERENCES dbo.NguoiDung(Id),
    ghiChu        NVARCHAR(1000) NOT NULL CONSTRAINT DF_Lenh_ghiChu DEFAULT '',
    trangThai     NVARCHAR(20) NOT NULL CONSTRAINT DF_Lenh_tt DEFAULT 'CHUA_THUC_HIEN'
        CONSTRAINT CK_Lenh_trangThai CHECK (trangThai IN ('CHUA_THUC_HIEN','DANG_THUC_HIEN','CHO_QC','HOAN_THANH','DA_HUY')),
    createdAt     DATETIME2 NOT NULL CONSTRAINT DF_Lenh_c DEFAULT SYSDATETIME(),
    updatedAt     DATETIME2 NOT NULL CONSTRAINT DF_Lenh_u DEFAULT SYSDATETIME()
);
GO

CREATE TABLE dbo.LenhSX_SanPham (
    Id             INT IDENTITY(1,1) PRIMARY KEY,
    lenhId         INT NOT NULL
        CONSTRAINT FK_LenhSP_Lenh FOREIGN KEY REFERENCES dbo.LenhSanXuat(Id) ON DELETE CASCADE,
    sanPhamId      INT NOT NULL
        CONSTRAINT FK_LenhSP_HH FOREIGN KEY REFERENCES dbo.HangHoa(Id),
    soLuongYeuCau  DECIMAL(18,4) NOT NULL CONSTRAINT CK_LenhSP_yc CHECK (soLuongYeuCau >= 1),
    soLuongDaLam   DECIMAL(18,4) NOT NULL CONSTRAINT DF_LenhSP_daLam DEFAULT 0,   -- tổ SX tự khai
    soLuongDat     DECIMAL(18,4) NOT NULL CONSTRAINT DF_LenhSP_dat   DEFAULT 0,   -- QC kết luận cuối
    soLuongHuy     DECIMAL(18,4) NOT NULL CONSTRAINT DF_LenhSP_huy   DEFAULT 0,   -- QC kết luận cuối
    soLuongSuaLai  DECIMAL(18,4) NOT NULL CONSTRAINT DF_LenhSP_sua   DEFAULT 0,   -- QC kết luận tạm
    CONSTRAINT CK_LenhSP_khongAm CHECK (soLuongDaLam >= 0 AND soLuongDat >= 0
                                        AND soLuongHuy >= 0 AND soLuongSuaLai >= 0)
);
GO

/* ============================================================
   5. CHỨNG TỪ NHẬP/XUẤT + TỒN KHO + THẺ KHO
   ============================================================ */

CREATE TABLE dbo.PhieuNhapXuat (
    Id             INT IDENTITY(1,1) PRIMARY KEY,
    maPhieu        NVARCHAR(30) NOT NULL CONSTRAINT UQ_PNX_ma UNIQUE,
    loaiPhieu      NVARCHAR(30) NOT NULL
        CONSTRAINT CK_PNX_loai CHECK (loaiPhieu IN
            ('NHAP_MUA','NHAP_SAN_XUAT','XUAT_SAN_XUAT','XUAT_BAN','NHAP_KHAC','XUAT_KHAC',   -- S5: tách KHAC (bản gốc 'Nhập khác' bị trừ kho)
             -- chỉ hệ thống sinh (vòng hàng lỗi trả lại):
             'NHAP_TRA_LAI','GIAI_PHONG_CACH_LY','XUAT_HUY','XUAT_TRA_NCC',
             -- chỉ hệ thống sinh (v7 — phiếu đảo khi huỷ phiếu lập sai):
             'XUAT_DAO','NHAP_DAO')),
    nguoiThucHien  INT NOT NULL CONSTRAINT FK_PNX_Nguoi FOREIGN KEY REFERENCES dbo.NguoiDung(Id),
    ngayThucHien   DATETIME2 NOT NULL CONSTRAINT DF_PNX_ngay DEFAULT SYSDATETIME(),
    phieuThamChieu NVARCHAR(1000) NULL,          -- chuỗi tự do: mã KHSX, link Gmail/Drive...
    toSanXuatId    INT NULL CONSTRAINT FK_PNX_To FOREIGN KEY REFERENCES dbo.ToSanXuat(Id),  -- chỉ phiếu *_SAN_XUAT — S4
    doiTac         NVARCHAR(200)  NULL,          -- tên đối tác (chuỗi, chưa phải FK)
    trangThai      NVARCHAR(20) NOT NULL CONSTRAINT DF_PNX_tt DEFAULT 'HOAN_THANH'
        CONSTRAINT CK_PNX_trangThai CHECK (trangThai IN ('CHO_DUYET','HOAN_THANH','TU_CHOI')),
    ghiChu         NVARCHAR(1000) NULL,
    phieuGocId     INT NULL CONSTRAINT FK_PNX_Goc FOREIGN KEY REFERENCES dbo.PhieuNhapXuat(Id),  -- v7: phiếu bị phiếu đảo này huỷ
    createdAt      DATETIME2 NOT NULL CONSTRAINT DF_PNX_c DEFAULT SYSDATETIME(),
    updatedAt      DATETIME2 NOT NULL CONSTRAINT DF_PNX_u DEFAULT SYSDATETIME(),
    -- v7: có phiếu gốc ⇔ là phiếu đảo (phiếu thường không trỏ phiếu khác, phiếu đảo không đứng một mình)
    CONSTRAINT CK_PNX_dao CHECK (
        (loaiPhieu IN ('XUAT_DAO','NHAP_DAO') AND phieuGocId IS NOT NULL) OR
        (loaiPhieu NOT IN ('XUAT_DAO','NHAP_DAO') AND phieuGocId IS NULL)),
    CONSTRAINT CK_PNX_khacGoc CHECK (phieuGocId IS NULL OR phieuGocId <> Id)
);
GO

CREATE TABLE dbo.PhieuNhapXuat_ChiTiet (
    Id         INT IDENTITY(1,1) PRIMARY KEY,
    phieuId    INT NOT NULL
        CONSTRAINT FK_PNXCT_Phieu FOREIGN KEY REFERENCES dbo.PhieuNhapXuat(Id) ON DELETE CASCADE,
    hangHoaId  INT NOT NULL
        CONSTRAINT FK_PNXCT_HH FOREIGN KEY REFERENCES dbo.HangHoa(Id),
    soLuong    DECIMAL(18,4) NOT NULL                     -- theo ĐƠN VỊ TỒN (số ghi vào kho)
        CONSTRAINT CK_PNXCT_soLuong CHECK (soLuong > 0),
    donGia     DECIMAL(18,4) NOT NULL CONSTRAINT DF_PNXCT_donGia DEFAULT 0   -- theo đơn vị tồn
        CONSTRAINT CK_PNXCT_donGia CHECK (donGia >= 0),   -- NHAP_MUA > 0: kiểm ở tầng ứng dụng (khác bảng)
    -- Lưu vết quy đổi (chỉ NHAP_MUA có đơn vị mua)
    soLuongMua DECIMAL(18,4) NULL,
    donViMua   NVARCHAR(30)  NULL,
    donGiaMua  DECIMAL(18,4) NULL,
    quyCachLo  NVARCHAR(200) NULL
);
GO

CREATE TABLE dbo.TonKho (
    Id             INT IDENTITY(1,1) PRIMARY KEY,
    hangHoaId      INT NOT NULL CONSTRAINT UQ_TonKho_HH UNIQUE        -- 1 dòng / mặt hàng
        CONSTRAINT FK_TonKho_HH FOREIGN KEY REFERENCES dbo.HangHoa(Id),
    soLuong        DECIMAL(18,4) NOT NULL CONSTRAINT DF_TonKho_sl   DEFAULT 0,   -- tồn THƯỜNG
    donGiaBinhQuan DECIMAL(18,4) NOT NULL CONSTRAINT DF_TonKho_dgbq DEFAULT 0,
    giaTriTon      DECIMAL(18,2) NOT NULL CONSTRAINT DF_TonKho_gt   DEFAULT 0,   -- ≈ soLuong × donGiaBinhQuan
    soLuongCachLy  DECIMAL(18,4) NOT NULL CONSTRAINT DF_TonKho_slcl DEFAULT 0,   -- tồn CÁCH LY
    giaTriCachLy   DECIMAL(18,2) NOT NULL CONSTRAINT DF_TonKho_gtcl DEFAULT 0,
    viTri          NVARCHAR(100) NOT NULL CONSTRAINT DF_TonKho_viTri DEFAULT N'Kho Tổng',
    createdAt      DATETIME2 NOT NULL CONSTRAINT DF_TonKho_c DEFAULT SYSDATETIME(),
    updatedAt      DATETIME2 NOT NULL CONSTRAINT DF_TonKho_u DEFAULT SYSDATETIME(),
    -- Tồn kho không bao giờ âm — lớp bảo vệ cuối cùng nếu ứng dụng có lỗi
    CONSTRAINT CK_TonKho_khongAm CHECK (soLuong >= 0 AND donGiaBinhQuan >= 0 AND giaTriTon >= 0
                                        AND soLuongCachLy >= 0 AND giaTriCachLy >= 0)
);
GO

CREATE TABLE dbo.TheKho (
    Id              INT IDENTITY(1,1) PRIMARY KEY,
    hangHoaId       INT NOT NULL
        CONSTRAINT FK_TheKho_HH FOREIGN KEY REFERENCES dbo.HangHoa(Id),
    phieuId         INT NOT NULL
        CONSTRAINT FK_TheKho_Phieu FOREIGN KEY REFERENCES dbo.PhieuNhapXuat(Id),
    loaiGiaoDich    NVARCHAR(10) NOT NULL
        CONSTRAINT CK_TheKho_loaiGD CHECK (loaiGiaoDich IN ('NHAP','XUAT')),
    loaiTon         NVARCHAR(10) NOT NULL CONSTRAINT DF_TheKho_loaiTon DEFAULT 'THUONG'
        CONSTRAINT CK_TheKho_loaiTon CHECK (loaiTon IN ('THUONG','CACH_LY')),
    soLuongGiaoDich DECIMAL(18,4) NOT NULL,
    tonTruoc        DECIMAL(18,4) NOT NULL,      -- tồn CỦA Ô loaiTon trước giao dịch
    tonSau          DECIMAL(18,4) NOT NULL,
    donGiaVon       DECIMAL(18,4) NOT NULL CONSTRAINT DF_TheKho_dg DEFAULT 0,
    thanhTienVon    DECIMAL(18,2) NOT NULL CONSTRAINT DF_TheKho_tt DEFAULT 0,   -- = soLuongGiaoDich × donGiaVon
    phieuThamChieu  NVARCHAR(1000) NOT NULL CONSTRAINT DF_TheKho_ptc DEFAULT '',
    dienGiai        NVARCHAR(1000) NOT NULL CONSTRAINT DF_TheKho_dgi DEFAULT '',
    nguoiThucHien   INT NOT NULL CONSTRAINT FK_TheKho_Nguoi FOREIGN KEY REFERENCES dbo.NguoiDung(Id),
    ngayGiaoDich    DATETIME2 NOT NULL CONSTRAINT DF_TheKho_ngay DEFAULT SYSDATETIME(),
    createdAt       DATETIME2 NOT NULL CONSTRAINT DF_TheKho_c DEFAULT SYSDATETIME(),
    updatedAt       DATETIME2 NOT NULL CONSTRAINT DF_TheKho_u DEFAULT SYSDATETIME(),
    -- Tính liên hoàn của sổ kho: nhập thì cộng, xuất thì trừ
    CONSTRAINT CK_TheKho_lienHoan CHECK (
        (loaiGiaoDich = 'NHAP' AND tonSau = tonTruoc + soLuongGiaoDich) OR
        (loaiGiaoDich = 'XUAT' AND tonSau = tonTruoc - soLuongGiaoDich)),
    CONSTRAINT CK_TheKho_khongAm CHECK (soLuongGiaoDich > 0 AND tonSau >= 0)
);
GO

/* ============================================================
   6. PHIẾU ĐỀ NGHỊ
   ============================================================ */

CREATE TABLE dbo.PhieuDeNghi (
    Id             INT IDENTITY(1,1) PRIMARY KEY,
    maPhieu        NVARCHAR(30) NOT NULL CONSTRAINT UQ_PDN_ma UNIQUE,
    loaiPhieu      NVARCHAR(20) NOT NULL
        CONSTRAINT CK_PDN_loai CHECK (loaiPhieu IN
            ('XUAT_NVL','XUAT_DIEU_CHUYEN','XUAT_BAN','NHAP_NVL','TRA_LAI_SX')),
    -- TRA_LAI_SX: phiếu XUAT_NVL gốc đã giao hàng lỗi
    phieuXuatGocId INT NULL CONSTRAINT FK_PDN_XuatGoc FOREIGN KEY REFERENCES dbo.PhieuDeNghi(Id),
    -- XUAT_NVL: nếu có → đây là phiếu XUẤT BÙ cho phiếu trả lại này
    phieuTraLaiId  INT NULL CONSTRAINT FK_PDN_TraLai  FOREIGN KEY REFERENCES dbo.PhieuDeNghi(Id),
    ngay           DATETIME2 NOT NULL CONSTRAINT DF_PDN_ngay DEFAULT SYSDATETIME(),
    nguoiDeNghi    NVARCHAR(100) NOT NULL CONSTRAINT DF_PDN_nguoiDN DEFAULT '',
    -- S4: bộ phận đề nghị = tổ sản xuất (bắt buộc với xuất NVL / trả lại — CK_PDN_toBatBuoc), kho = danh mục Kho
    toSanXuatId    INT NULL CONSTRAINT FK_PDN_To      FOREIGN KEY REFERENCES dbo.ToSanXuat(Id),     -- = bộ phận đề nghị; bắt buộc với XUAT_NVL / TRA_LAI_SX — S4
    khoXuatId      INT NOT NULL CONSTRAINT FK_PDN_KhoXuat FOREIGN KEY REFERENCES dbo.Kho(Id),   -- với NHAP_NVL / TRA_LAI_SX là kho NHẬN — S4
    khoNhapId      INT NULL CONSTRAINT FK_PDN_KhoNhap FOREIGN KEY REFERENCES dbo.Kho(Id),       -- chỉ XUAT_DIEU_CHUYEN, khác kho xuất — S4
    lyDo           NVARCHAR(1000) NOT NULL CONSTRAINT DF_PDN_lyDo   DEFAULT '',
    phuongTienVC   NVARCHAR(150) NOT NULL CONSTRAINT DF_PDN_ptvc    DEFAULT '',   -- XUAT_DIEU_CHUYEN
    benChiuPhiVC   NVARCHAR(100) NOT NULL CONSTRAINT DF_PDN_bcp     DEFAULT '',   -- XUAT_DIEU_CHUYEN
    maSoThue       NVARCHAR(30)  NOT NULL CONSTRAINT DF_PDN_mst     DEFAULT '',   -- XUAT_BAN
    soDienThoai    NVARCHAR(30)  NOT NULL CONSTRAINT DF_PDN_sdt     DEFAULT '',   -- XUAT_BAN
    trangThai      NVARCHAR(20) NOT NULL CONSTRAINT DF_PDN_tt DEFAULT 'CHO_DUYET'
        CONSTRAINT CK_PDN_trangThai CHECK (trangThai IN ('CHO_DUYET','DA_DUYET','HOAN_THANH','TU_CHOI')),
    nguoiTao       INT NOT NULL CONSTRAINT FK_PDN_NguoiTao   FOREIGN KEY REFERENCES dbo.NguoiDung(Id),
    nguoiDuyet     INT NULL     CONSTRAINT FK_PDN_NguoiDuyet FOREIGN KEY REFERENCES dbo.NguoiDung(Id),
    ngayDuyet      DATETIME2 NULL,
    ghiChu         NVARCHAR(1000) NOT NULL CONSTRAINT DF_PDN_ghiChu DEFAULT '',
    createdAt      DATETIME2 NOT NULL CONSTRAINT DF_PDN_c DEFAULT SYSDATETIME(),
    updatedAt      DATETIME2 NOT NULL CONSTRAINT DF_PDN_u DEFAULT SYSDATETIME(),
    -- Quy tắc nối phiếu (hangTraLai.js): chỉ TRA_LAI_SX có phiếu gốc, chỉ XUAT_NVL có phiếu trả lại
    CONSTRAINT CK_PDN_xuatGoc CHECK (phieuXuatGocId IS NULL OR loaiPhieu = 'TRA_LAI_SX'),
    CONSTRAINT CK_PDN_traLai  CHECK (phieuTraLaiId  IS NULL OR loaiPhieu = 'XUAT_NVL'),
    -- TRA_LAI_SX bắt buộc phiếu gốc + lý do (phieuDeNghiController.js)
    CONSTRAINT CK_PDN_traLaiBatBuoc CHECK (loaiPhieu <> 'TRA_LAI_SX'
        OR (phieuXuatGocId IS NOT NULL AND LEN(LTRIM(RTRIM(lyDo))) > 0)),
    -- S4: hàng giao cho / trả về từ một tổ cụ thể
    CONSTRAINT CK_PDN_toBatBuoc CHECK (loaiPhieu NOT IN ('XUAT_NVL','TRA_LAI_SX') OR toSanXuatId IS NOT NULL),
    -- S4: điều chuyển phải có kho nhập, khác kho xuất; loại khác không có kho nhập
    CONSTRAINT CK_PDN_khoNhap CHECK ((loaiPhieu = 'XUAT_DIEU_CHUYEN' AND khoNhapId IS NOT NULL AND khoNhapId <> khoXuatId)
                                  OR (loaiPhieu <> 'XUAT_DIEU_CHUYEN' AND khoNhapId IS NULL))
);
GO

CREATE TABLE dbo.PhieuDeNghi_ChiTiet (
    Id        INT IDENTITY(1,1) PRIMARY KEY,
    phieuId   INT NOT NULL
        CONSTRAINT FK_PDNCT_Phieu FOREIGN KEY REFERENCES dbo.PhieuDeNghi(Id) ON DELETE CASCADE,
    hangHoaId INT NULL
        CONSTRAINT FK_PDNCT_HH FOREIGN KEY REFERENCES dbo.HangHoa(Id),
    maHang    NVARCHAR(50)  NOT NULL CONSTRAINT DF_PDNCT_ma  DEFAULT '',   -- snapshot lúc lập phiếu
    tenHang   NVARCHAR(300) NOT NULL CONSTRAINT DF_PDNCT_ten DEFAULT '',
    dvt       NVARCHAR(30)  NOT NULL CONSTRAINT DF_PDNCT_dvt DEFAULT '',
    slCan     DECIMAL(18,4) NOT NULL CONSTRAINT DF_PDNCT_slCan DEFAULT 0,
    thucXuat  DECIMAL(18,4) NOT NULL CONSTRAINT DF_PDNCT_thucX DEFAULT 0,  -- 0 = dùng slCan
    -- S2: đơn giá theo đơn vị tồn. Phiếu NHAP_NVL bắt buộc > 0 — kiểm ở ứng dụng khi duyệt (quy tắc khác bảng);
    -- phiếu xuất để 0 (xuất theo giá vốn bình quân, không dùng cột này)
    donGia    DECIMAL(18,4) NOT NULL CONSTRAINT DF_PDNCT_donGia DEFAULT 0,
    ghiChu    NVARCHAR(500) NOT NULL CONSTRAINT DF_PDNCT_ghiChu DEFAULT '',
    CONSTRAINT CK_PDNCT_khongAm CHECK (slCan >= 0 AND thucXuat >= 0 AND donGia >= 0)
);
GO

/* ============================================================
   7. KIỂM TRA CHẤT LƯỢNG (QC)
   ============================================================ */

CREATE TABLE dbo.KiemTraChatLuong (
    Id             INT IDENTITY(1,1) PRIMARY KEY,
    maKiemTra      NVARCHAR(30) NOT NULL CONSTRAINT UQ_QC_ma UNIQUE,
    loaiKiemDinh   NVARCHAR(20) NOT NULL CONSTRAINT DF_QC_loai DEFAULT 'DAU_VAO'
        CONSTRAINT CK_QC_loai CHECK (loaiKiemDinh IN ('DAU_VAO','DAU_RA','XUAT_KHO','HANG_TRA_LAI')),
    hinhThucKiem   NVARCHAR(10) NOT NULL CONSTRAINT DF_QC_hinhThuc DEFAULT 'TOAN_BO'
        CONSTRAINT CK_QC_hinhThuc CHECK (hinhThucKiem IN ('TOAN_BO','XAC_SUAT')),
    nguoiKiem      INT NOT NULL CONSTRAINT FK_QC_Nguoi FOREIGN KEY REFERENCES dbo.NguoiDung(Id),
    phieuThamChieu NVARCHAR(1000) NULL,
    lenhSanXuatId  INT NULL CONSTRAINT FK_QC_Lenh FOREIGN KEY REFERENCES dbo.LenhSanXuat(Id),
    phieuDeNghiId  INT NULL CONSTRAINT FK_QC_PDN  FOREIGN KEY REFERENCES dbo.PhieuDeNghi(Id),
    nhaCungCapId   INT NULL CONSTRAINT FK_QC_NCC  FOREIGN KEY REFERENCES dbo.DoiTac(Id),
    ketQua         NVARCHAR(20) NOT NULL CONSTRAINT DF_QC_ketQua DEFAULT 'CHO_KIEM_TRA'
        CONSTRAINT CK_QC_ketQua CHECK (ketQua IN ('DAT','KHONG_DAT','DUYET_MOT_PHAN','CHO_KIEM_TRA')),
    daGhiKho       BIT NOT NULL CONSTRAINT DF_QC_daGhiKho DEFAULT 0,   -- true → khoá phiếu
    ghiChu         NVARCHAR(1000) NULL,
    createdAt      DATETIME2 NOT NULL CONSTRAINT DF_QC_c DEFAULT SYSDATETIME(),
    updatedAt      DATETIME2 NOT NULL CONSTRAINT DF_QC_u DEFAULT SYSDATETIME(),
    -- Quy tắc của qaqcController.createPhieuKiemDinh, đưa xuống CSDL:
    CONSTRAINT CK_QC_lenhChiDauRa   CHECK (lenhSanXuatId IS NULL OR loaiKiemDinh = 'DAU_RA'),
    CONSTRAINT CK_QC_pdnTheoLoai    CHECK (phieuDeNghiId IS NULL OR loaiKiemDinh IN ('XUAT_KHO','HANG_TRA_LAI')),
    CONSTRAINT CK_QC_xuatKhoCanPDN  CHECK (loaiKiemDinh <> 'XUAT_KHO' OR phieuDeNghiId IS NOT NULL),
    CONSTRAINT CK_QC_nccChiTraLai   CHECK (nhaCungCapId IS NULL OR loaiKiemDinh = 'HANG_TRA_LAI'),
    CONSTRAINT CK_QC_traLaiToanBo   CHECK (loaiKiemDinh <> 'HANG_TRA_LAI' OR hinhThucKiem = 'TOAN_BO')
);
GO

CREATE TABLE dbo.QC_ChiTiet (
    Id             INT IDENTITY(1,1) PRIMARY KEY,
    kiemTraId      INT NOT NULL
        CONSTRAINT FK_QCCT_QC FOREIGN KEY REFERENCES dbo.KiemTraChatLuong(Id) ON DELETE CASCADE,
    hangHoaId      INT NOT NULL
        CONSTRAINT FK_QCCT_HH FOREIGN KEY REFERENCES dbo.HangHoa(Id),
    soLuongLo      DECIMAL(18,4) NOT NULL CONSTRAINT DF_QCCT_lo   DEFAULT 0,   -- cỡ lô (kiểm xác suất)
    soLuongKiemTra DECIMAL(18,4) NOT NULL,                                       -- cỡ mẫu nếu XAC_SUAT
    soLuongDat     DECIMAL(18,4) NOT NULL,
    soLuongSuaLai  DECIMAL(18,4) NOT NULL CONSTRAINT DF_QCCT_sua  DEFAULT 0,   -- kết luận TẠM
    soLuongHuy     DECIMAL(18,4) NOT NULL CONSTRAINT DF_QCCT_huy  DEFAULT 0,   -- kết luận cuối
    soLuongTraNCC  DECIMAL(18,4) NOT NULL CONSTRAINT DF_QCCT_ncc  DEFAULT 0,   -- kết luận cuối (HANG_TRA_LAI)
    soLuongLoi     DECIMAL(18,4) NOT NULL CONSTRAINT DF_QCCT_loi  DEFAULT 0,
    loaiLoi        NVARCHAR(300) NULL,
    CONSTRAINT CK_QCCT_khongAm CHECK (soLuongLo >= 0 AND soLuongKiemTra >= 0 AND soLuongDat >= 0
                                      AND soLuongSuaLai >= 0 AND soLuongHuy >= 0 AND soLuongTraNCC >= 0),
    -- soLuongLoi là số dẫn xuất → CSDL bắt buộc phải khớp, không cho nhập tay lệch
    CONSTRAINT CK_QCCT_soLuongLoi CHECK (soLuongLoi = soLuongSuaLai + soLuongHuy + soLuongTraNCC)
);
GO

-- Mảng phieuKhoSinhRa (Mongo) → bảng nối nhiều–nhiều QC ↔ phiếu kho do QC sinh ra
CREATE TABLE dbo.QC_PhieuKhoSinhRa (
    kiemTraId       INT NOT NULL
        CONSTRAINT FK_QCPK_QC FOREIGN KEY REFERENCES dbo.KiemTraChatLuong(Id) ON DELETE CASCADE,
    phieuNhapXuatId INT NOT NULL
        CONSTRAINT FK_QCPK_PNX FOREIGN KEY REFERENCES dbo.PhieuNhapXuat(Id),
    CONSTRAINT PK_QC_PhieuKhoSinhRa PRIMARY KEY (kiemTraId, phieuNhapXuatId)
);
GO

/* ============================================================
   8. CHỈ MỤC (index) — khớp các index của Mongoose + khoá ngoại hay JOIN
   ============================================================ */
CREATE INDEX IX_BOM_ThanhPham       ON dbo.DinhMucBOM(thanhPhamId);
-- Mỗi thành phẩm chỉ 1 BOM ĐANG hiệu lực (code bóc tách dùng findOne → ngầm giả định điều này).
-- Khảo sát 2026-10-05: 161 BOM, 0 thành phẩm vi phạm. BOM cũ NGUNG_SU_DUNG thì giữ bao nhiêu cũng được.
CREATE UNIQUE INDEX UX_BOM_MotBanHieuLuc ON dbo.DinhMucBOM(thanhPhamId) WHERE trangThai = 'DANG_SU_DUNG';
CREATE INDEX IX_BOMCT_Bom           ON dbo.DinhMucBOM_ChiTiet(bomId);
CREATE INDEX IX_BOMCT_VatTu         ON dbo.DinhMucBOM_ChiTiet(vatTuId);
CREATE INDEX IX_KHSX_TrangThai      ON dbo.KeHoachSanXuat(trangThai);
CREATE INDEX IX_KHSX_To             ON dbo.KeHoachSanXuat(toSanXuatId);
CREATE INDEX IX_KHSXVT_KH           ON dbo.KHSX_VatTu(keHoachId);
CREATE INDEX IX_Lenh_TrangThai      ON dbo.LenhSanXuat(trangThai);
CREATE INDEX IX_Lenh_To             ON dbo.LenhSanXuat(toSanXuatId);
CREATE INDEX IX_LenhSP_Lenh         ON dbo.LenhSX_SanPham(lenhId);
CREATE INDEX IX_PNX_Ngay            ON dbo.PhieuNhapXuat(ngayThucHien DESC);
CREATE INDEX IX_PNX_Loai            ON dbo.PhieuNhapXuat(loaiPhieu);
-- v7: mỗi phiếu chỉ bị huỷ (đảo) một lần — hai Quản trị bấm Huỷ cùng lúc thì lần sau bị CSDL chặn
CREATE UNIQUE INDEX UX_PNX_PhieuGoc ON dbo.PhieuNhapXuat(phieuGocId) WHERE phieuGocId IS NOT NULL;
CREATE INDEX IX_PNXCT_Phieu         ON dbo.PhieuNhapXuat_ChiTiet(phieuId);
CREATE INDEX IX_PNXCT_HH            ON dbo.PhieuNhapXuat_ChiTiet(hangHoaId);
CREATE INDEX IX_TheKho_HH_Ngay      ON dbo.TheKho(hangHoaId, ngayGiaoDich DESC);
CREATE INDEX IX_TheKho_Phieu        ON dbo.TheKho(phieuId);
CREATE INDEX IX_PDN_Loai_TrangThai  ON dbo.PhieuDeNghi(loaiPhieu, trangThai);
CREATE INDEX IX_PDN_XuatGoc         ON dbo.PhieuDeNghi(phieuXuatGocId);
CREATE INDEX IX_PDN_TraLai          ON dbo.PhieuDeNghi(phieuTraLaiId);
CREATE INDEX IX_PDNCT_Phieu         ON dbo.PhieuDeNghi_ChiTiet(phieuId);
CREATE INDEX IX_QC_PDN              ON dbo.KiemTraChatLuong(phieuDeNghiId);
CREATE INDEX IX_QC_Lenh             ON dbo.KiemTraChatLuong(lenhSanXuatId);
CREATE INDEX IX_QCCT_QC             ON dbo.QC_ChiTiet(kiemTraId);
GO

/* ============================================================
   9. SINH MÃ CHỨNG TỪ BẰNG SEQUENCE (S1)
   ------------------------------------------------------------
   Vì sao: bản MongoDB sinh mã = "đếm số bản ghi + 1" → xoá 1 bản ghi rồi tạo mới sẽ TRÙNG mã
   (lỗi vì cột mã UNIQUE), và 2 người tạo cùng lúc cũng có thể trùng.
   SEQUENCE do SQL Server cấp: mỗi lần gọi một số mới, không quay lại kể cả khi transaction ROLLBACK
   → mã có thể "nhảy cóc" (bỏ số) nhưng KHÔNG BAO GIỜ trùng.
   ============================================================ */

-- Danh mục loại mã: một chỗ duy nhất khai báo tiền tố, độ dài số, sequence và cột chứa mã
CREATE TABLE dbo.DanhMucMa (
    loai        NVARCHAR(10)  NOT NULL CONSTRAINT PK_DanhMucMa PRIMARY KEY,   -- = tiền tố mã
    tenSequence SYSNAME       NOT NULL CONSTRAINT UQ_DanhMucMa_seq UNIQUE,
    doDai       TINYINT       NOT NULL CONSTRAINT CK_DanhMucMa_doDai CHECK (doDai BETWEEN 3 AND 8),
    bang        SYSNAME       NOT NULL,      -- bảng chứa mã (để đồng bộ khi chuyển dữ liệu cũ)
    cot         SYSNAME       NOT NULL,
    moTa        NVARCHAR(200) NOT NULL
);
GO

INSERT dbo.DanhMucMa (loai, tenSequence, doDai, bang, cot, moTa) VALUES
 ('KHSX', 'seq_KHSX', 3, 'KeHoachSanXuat',   'maKeHoach', N'Kế hoạch sản xuất'),
 ('LS',   'seq_LS',   4, 'LenhSanXuat',      'maLenh',    N'Lệnh sản xuất'),
 ('QC',   'seq_QC',   3, 'KiemTraChatLuong', 'maKiemTra', N'Phiếu kiểm tra chất lượng'),
 ('PN',   'seq_PN',   4, 'PhieuNhapXuat',    'maPhieu',   N'Phiếu nhập kho'),
 ('PX',   'seq_PX',   4, 'PhieuNhapXuat',    'maPhieu',   N'Phiếu xuất kho'),
 ('PCL',  'seq_PCL',  4, 'PhieuNhapXuat',    'maPhieu',   N'Phiếu giải phóng cách ly'),
 ('PDNX', 'seq_PDNX', 4, 'PhieuDeNghi',      'maPhieu',   N'Đề nghị xuất NVL'),
 ('PDDC', 'seq_PDDC', 4, 'PhieuDeNghi',      'maPhieu',   N'Đề nghị xuất điều chuyển'),
 ('PDXB', 'seq_PDXB', 4, 'PhieuDeNghi',      'maPhieu',   N'Đề nghị xuất bán'),
 ('PDNN', 'seq_PDNN', 4, 'PhieuDeNghi',      'maPhieu',   N'Đề nghị nhập NVL'),
 ('PDTL', 'seq_PDTL', 4, 'PhieuDeNghi',      'maPhieu',   N'Phiếu trả lại NVL lỗi');
GO

-- Tạo sequence theo danh mục: mỗi loại một bộ đếm riêng, bắt đầu từ 1, không lặp vòng
DECLARE @taoSeq NVARCHAR(MAX) = N'';
SELECT @taoSeq += N'CREATE SEQUENCE dbo.' + QUOTENAME(tenSequence)
                + N' AS INT START WITH 1 INCREMENT BY 1 MINVALUE 1 NO CYCLE CACHE 10;'
FROM dbo.DanhMucMa;
EXEC sp_executesql @taoSeq;
GO

/* Lấy mã mới:  DECLARE @ma NVARCHAR(30); EXEC dbo.sp_SinhMa 'PDNX', @ma OUTPUT;  → 'PDNX-0001'
   Backend gọi thủ tục này TRONG transaction lưu chứng từ. */
CREATE PROCEDURE dbo.sp_SinhMa
    @loai NVARCHAR(10),
    @ma   NVARCHAR(30) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @seq SYSNAME, @doDai TINYINT, @so INT, @sql NVARCHAR(300);

    SELECT @seq = tenSequence, @doDai = doDai FROM dbo.DanhMucMa WHERE loai = @loai;
    IF @seq IS NULL
        THROW 50001, N'Loại mã không có trong DanhMucMa', 1;

    -- Tên sequence lấy từ bảng danh mục (không lấy từ người dùng) và được QUOTENAME → an toàn
    SET @sql = N'SET @so = NEXT VALUE FOR dbo.' + QUOTENAME(@seq) + N';';
    EXEC sp_executesql @sql, N'@so INT OUTPUT', @so = @so OUTPUT;

    -- Đệm số 0 bên trái; vượt độ dài thì giữ nguyên số (KHSX-1000), không cắt
    DECLARE @chuoi VARCHAR(12) = CAST(@so AS VARCHAR(12));
    SET @ma = @loai + N'-' + CASE WHEN LEN(@chuoi) >= @doDai THEN @chuoi
                                  ELSE RIGHT(REPLICATE('0', @doDai) + @chuoi, @doDai) END;
END;
GO

/* Đồng bộ sequence với dữ liệu ĐÃ CÓ — chạy MỘT LẦN sau khi chuyển dữ liệu cũ từ MongoDB sang,
   để số tiếp theo lớn hơn mã lớn nhất hiện có (vd đã có PDNX-0957 → mã mới là PDNX-0958).
   Mã không đúng dạng TIỀN_TỐ-SỐ (vd 'PN-DEMO-0001') bị bỏ qua. */
CREATE PROCEDURE dbo.sp_DongBoSequence
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @loai NVARCHAR(10), @seq SYSNAME, @bang SYSNAME, @cot SYSNAME, @max INT, @sql NVARCHAR(1000);

    DECLARE c CURSOR LOCAL FAST_FORWARD FOR SELECT loai, tenSequence, bang, cot FROM dbo.DanhMucMa;
    OPEN c;
    FETCH NEXT FROM c INTO @loai, @seq, @bang, @cot;
    WHILE @@FETCH_STATUS = 0
    BEGIN
        SET @max = NULL;
        SET @sql = N'SELECT @max = MAX(TRY_CAST(SUBSTRING(' + QUOTENAME(@cot) + N', LEN(@loai) + 2, 30) AS INT))'
                 + N' FROM dbo.' + QUOTENAME(@bang)
                 + N' WHERE ' + QUOTENAME(@cot) + N' LIKE @loai + N''-%''';
        EXEC sp_executesql @sql, N'@loai NVARCHAR(10), @max INT OUTPUT', @loai = @loai, @max = @max OUTPUT;

        SET @sql = N'ALTER SEQUENCE dbo.' + QUOTENAME(@seq) + N' RESTART WITH '
                 + CAST(ISNULL(@max, 0) + 1 AS NVARCHAR(12)) + N';';
        EXEC sp_executesql @sql;

        FETCH NEXT FROM c INTO @loai, @seq, @bang, @cot;
    END;
    CLOSE c; DEALLOCATE c;
END;
GO

PRINT N'Đã tạo xong schema QLSX Xưởng GT (24 bảng: 23 nghiệp vụ + DanhMucMa; 11 sequence).';
GO
