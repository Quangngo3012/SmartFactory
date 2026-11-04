/* ============================================================
   Nâng CSDL đang dùng từ v6 lên v7 — KHÔNG mất dữ liệu (CSDL tạo mới thì schema.sql đã có sẵn v7)
   v7: huỷ phiếu kho lập sai bằng phiếu đảo (US-AD-06) — xem ghi chú "Phiên bản 7" đầu schema.sql

     powershell -File DATN/sql/chay-sql.ps1 -CSDL QLSX_XuongGT nang-cap-v7.sql

   Chạy lại nhiều lần được: bước nào đã có thì bỏ qua.
   ============================================================ */
SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO

IF COL_LENGTH('dbo.PhieuNhapXuat', 'phieuGocId') IS NULL
BEGIN
    ALTER TABLE dbo.PhieuNhapXuat ADD phieuGocId INT NULL
        CONSTRAINT FK_PNX_Goc FOREIGN KEY REFERENCES dbo.PhieuNhapXuat(Id);
    PRINT N'+ PhieuNhapXuat.phieuGocId';
END
GO

-- Danh sách loại phiếu: thay ràng buộc cũ bằng bản có thêm 2 loại phiếu đảo
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_PNX_loai' AND definition LIKE '%XUAT_DAO%')
BEGIN
    IF OBJECT_ID('dbo.CK_PNX_loai', 'C') IS NOT NULL ALTER TABLE dbo.PhieuNhapXuat DROP CONSTRAINT CK_PNX_loai;
    ALTER TABLE dbo.PhieuNhapXuat ADD CONSTRAINT CK_PNX_loai CHECK (loaiPhieu IN
        ('NHAP_MUA','NHAP_SAN_XUAT','XUAT_SAN_XUAT','XUAT_BAN','NHAP_KHAC','XUAT_KHAC',
         'NHAP_TRA_LAI','GIAI_PHONG_CACH_LY','XUAT_HUY','XUAT_TRA_NCC',
         'XUAT_DAO','NHAP_DAO'));
    PRINT N'+ CK_PNX_loai: thêm XUAT_DAO, NHAP_DAO';
END
GO

IF OBJECT_ID('dbo.CK_PNX_dao', 'C') IS NULL
BEGIN
    ALTER TABLE dbo.PhieuNhapXuat ADD CONSTRAINT CK_PNX_dao CHECK (
        (loaiPhieu IN ('XUAT_DAO','NHAP_DAO') AND phieuGocId IS NOT NULL) OR
        (loaiPhieu NOT IN ('XUAT_DAO','NHAP_DAO') AND phieuGocId IS NULL));
    PRINT N'+ CK_PNX_dao';
END
IF OBJECT_ID('dbo.CK_PNX_khacGoc', 'C') IS NULL
BEGIN
    ALTER TABLE dbo.PhieuNhapXuat ADD CONSTRAINT CK_PNX_khacGoc CHECK (phieuGocId IS NULL OR phieuGocId <> Id);
    PRINT N'+ CK_PNX_khacGoc';
END
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_PNX_PhieuGoc' AND object_id = OBJECT_ID('dbo.PhieuNhapXuat'))
BEGIN
    CREATE UNIQUE INDEX UX_PNX_PhieuGoc ON dbo.PhieuNhapXuat(phieuGocId) WHERE phieuGocId IS NOT NULL;
    PRINT N'+ UX_PNX_PhieuGoc';
END
GO

PRINT N'== CSDL đã ở v7';
GO
