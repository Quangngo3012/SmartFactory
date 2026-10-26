/* ============================================================
   QLSX Xưởng GT — Bóc tách BOM đa cấp + tồn khả dụng (MRP) bằng SQL
   Chạy SAU schema.sql:
     sqlcmd -S .\SQLEXPRESS -E -C -f 65001 -d QLSX_XuongGT -i bom_mrp.sql
   ------------------------------------------------------------
   Cài đặt tương đương bằng SQL của khsxController.js:
     explodeBOM()      → dbo.fn_BocTachBOM        (CTE đệ quy)
     lamTronTheoDVT()  → dbo.fn_LamTronTheoDVT
     tinhDaCamKet()    → dbo.fn_DaCamKet
     calculateBOM()    → dbo.fn_NhuCauVatTu
   Mục đích: (1) minh hoạ cho báo cáo — thuật toán đệ quy diễn đạt bằng
   truy vấn tập hợp; (2) đối chiếu kết quả với bản JavaScript.
   ============================================================ */

SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO

IF OBJECT_ID('dbo.fn_VongLapBOM')     IS NOT NULL DROP FUNCTION dbo.fn_VongLapBOM;
IF OBJECT_ID('dbo.fn_NhuCauVatTu')    IS NOT NULL DROP FUNCTION dbo.fn_NhuCauVatTu;
IF OBJECT_ID('dbo.fn_BocTachBOM')     IS NOT NULL DROP FUNCTION dbo.fn_BocTachBOM;
IF OBJECT_ID('dbo.fn_DaCamKet')       IS NOT NULL DROP FUNCTION dbo.fn_DaCamKet;
IF OBJECT_ID('dbo.fn_LamTronTheoDVT') IS NOT NULL DROP FUNCTION dbo.fn_LamTronTheoDVT;
IF TYPE_ID('dbo.DanhSachSanXuat')     IS NOT NULL DROP TYPE dbo.DanhSachSanXuat;
GO

/* ------------------------------------------------------------
   Kiểu bảng: danh sách thành phẩm cần sản xuất (tham số đầu vào)
   ------------------------------------------------------------ */
CREATE TYPE dbo.DanhSachSanXuat AS TABLE (
    thanhPhamId INT           NOT NULL,
    soLuong     DECIMAL(18,4) NOT NULL
);
GO

/* ------------------------------------------------------------
   Làm tròn theo ĐVT — chỉ gọi MỘT LẦN ở bảng tổng hợp cuối
   ĐVT đo lường (Met, Kg, m2...) giữ 4 số lẻ; ĐVT rời rạc (Cái, Bộ...) làm tròn LÊN.
   So sánh không phân biệt dấu (CI_AI) để 'Mét' = 'met', 'Lít' = 'lit'.
   ------------------------------------------------------------ */
CREATE FUNCTION dbo.fn_LamTronTheoDVT (@soLuong DECIMAL(38,10), @dvt NVARCHAR(30))
RETURNS DECIMAL(18,4)
-- ⚠️ INLINE = OFF bắt buộc: SQL Server 2019 bản gốc (15.0.2000.5) inline hàm này SAI —
-- fn(2.1, 'Mét') trả 2.0 thay vì 2.1 (đã kiểm chứng 2026-10-05). Cài bản vá CU mới cũng hết lỗi.
WITH INLINE = OFF
AS
BEGIN
    IF LOWER(LTRIM(RTRIM(@dvt))) COLLATE Latin1_General_CI_AI IN
       (N'm', N'met', N'kg', N'g', N'gram', N'l', N'lit', N'ml', N'm2', N'm3',
        N'tan', N'yard', N'cm', N'mm')
        RETURN ROUND(@soLuong, 4);
    RETURN CEILING(@soLuong - 0.000000001);   -- trừ epsilon: 3,0000000001 không bị đội lên 4
END;
GO

/* ------------------------------------------------------------
   Bóc tách BOM đa cấp (CTE đệ quy)
   - Chỉ dùng BOM DANG_SU_DUNG
   - Hao hụt nhân dồn theo từng cấp: cần = SL cha × định mức × (1 + hao hụt%)
   - Chống vòng lặp: duongDi lưu chuỗi Id đã đi qua trên nhánh, gặp lại thì dừng
   - @chiCapMot = 1: chỉ nổ 1 cấp (bán thành phẩm con là 1 dòng, không nổ tiếp)
   - Dòng kết quả = "lá": món không còn BOM hiệu lực, hoặc đã chạm cấp 1 khi @chiCapMot = 1
   - KHÔNG làm tròn ở đây (làm tròn từng nhánh sẽ làm phồng vật tư dùng chung)
   ------------------------------------------------------------ */
CREATE FUNCTION dbo.fn_BocTachBOM (@ds dbo.DanhSachSanXuat READONLY, @chiCapMot BIT)
RETURNS TABLE
AS
RETURN
WITH BomHieuLuc AS (
    SELECT b.thanhPhamId, ct.vatTuId, ct.soLuong, ct.haoHut_PhanTram
    FROM dbo.DinhMucBOM b
    JOIN dbo.DinhMucBOM_ChiTiet ct ON ct.bomId = b.Id
    WHERE b.trangThai = 'DANG_SU_DUNG'
),
Cay AS (
    -- Neo: các thành phẩm được yêu cầu (cấp 0)
    SELECT  y.thanhPhamId                                         AS hangHoaId,
            CAST(y.soLuong AS DECIMAL(28,10))                     AS soLuongCan,
            0                                                     AS capDo,
            CAST('/' + CAST(y.thanhPhamId AS VARCHAR(12)) + '/' AS VARCHAR(4000)) AS duongDi
    FROM @ds y
    UNION ALL
    -- Đệ quy: đi xuống từng dòng vật tư của BOM cha
    SELECT  b.vatTuId,
            CAST(c.soLuongCan * b.soLuong * (1 + b.haoHut_PhanTram / 100) AS DECIMAL(28,10)),
            c.capDo + 1,
            CAST(c.duongDi + CAST(b.vatTuId AS VARCHAR(12)) + '/' AS VARCHAR(4000))
    FROM Cay c
    JOIN BomHieuLuc b ON b.thanhPhamId = c.hangHoaId
    WHERE c.duongDi NOT LIKE '%/' + CAST(b.vatTuId AS VARCHAR(12)) + '/%'   -- chống vòng lặp
      AND (@chiCapMot = 0 OR c.capDo < 1)                                    -- chỉ cấp 1
)
SELECT  c.hangHoaId              AS vatTuId,
        SUM(c.soLuongCan)        AS tongCanThiet     -- chưa làm tròn
FROM Cay c
WHERE NOT EXISTS (SELECT 1 FROM BomHieuLuc b WHERE b.thanhPhamId = c.hangHoaId)
   OR (@chiCapMot = 1 AND c.capDo >= 1)
GROUP BY c.hangHoaId;
GO

/* ------------------------------------------------------------
   Đã cam kết = Σ tongCanThiet của các kế hoạch ĐANG MỞ (CHO_DUYET + DA_DUYET)
   Cộng trên KHSX_NhuCau ĐÚNG CẤP với chế độ đang tính — không cộng KHSX_VatTu (bảng hiển thị,
   mỗi KH có thể lưu ở một cấp khác nhau → cộng lẫn bán thành phẩm với NVL gốc).
   @boQuaKeHoachId: khi tính lại cho 1 KH đã có, không tự tính chính nó là đã cam kết
   ------------------------------------------------------------ */
CREATE FUNCTION dbo.fn_DaCamKet (@boQuaKeHoachId INT, @chiCapMot BIT)
RETURNS TABLE
AS
RETURN
SELECT  nc.vatTuId, SUM(nc.tongCanThiet) AS daCamKet
FROM dbo.KHSX_NhuCau nc
JOIN dbo.KeHoachSanXuat kh ON kh.Id = nc.keHoachId
WHERE kh.trangThai IN ('CHO_DUYET', 'DA_DUYET')
  AND nc.cap = CASE WHEN @chiCapMot = 1 THEN 'CAP_1' ELSE 'NVL_GOC' END
  AND (@boQuaKeHoachId IS NULL OR kh.Id <> @boQuaKeHoachId)
GROUP BY nc.vatTuId;
GO

/* ------------------------------------------------------------
   Bảng nhu cầu vật tư hoàn chỉnh (= response của POST /api/khsx/boc-tach)
     tonKhaDung = tonVatLy − daCamKet           (có thể âm nếu đã hứa vượt tồn)
     canMuaThem = max(0, tongCanThiet − tonKhaDung)
   ------------------------------------------------------------ */
CREATE FUNCTION dbo.fn_NhuCauVatTu (@ds dbo.DanhSachSanXuat READONLY, @chiCapMot BIT, @boQuaKeHoachId INT)
RETURNS TABLE
AS
RETURN
SELECT  hh.Id                                                    AS vatTuId,
        hh.maHangHoa,
        hh.tenHangHoa,
        hh.donViTinh,
        x.tongCanThiet,
        x.tonVatLy,
        x.daCamKet,
        x.tonVatLy - x.daCamKet                                  AS tonKhaDung,
        dbo.fn_LamTronTheoDVT(
            CASE WHEN x.tongCanThiet - (x.tonVatLy - x.daCamKet) > 0
                 THEN x.tongCanThiet - (x.tonVatLy - x.daCamKet) ELSE 0 END,
            hh.donViTinh)                                        AS canMuaThem
FROM dbo.fn_BocTachBOM(@ds, @chiCapMot) bt
JOIN dbo.HangHoa hh ON hh.Id = bt.vatTuId
LEFT JOIN dbo.TonKho tk ON tk.hangHoaId = bt.vatTuId
LEFT JOIN dbo.fn_DaCamKet(@boQuaKeHoachId, @chiCapMot) ck ON ck.vatTuId = bt.vatTuId
CROSS APPLY (SELECT dbo.fn_LamTronTheoDVT(bt.tongCanThiet, hh.donViTinh) AS tongCanThiet,
                    ISNULL(tk.soLuong, 0)   AS tonVatLy,
                    ISNULL(ck.daCamKet, 0)  AS daCamKet) x;
GO

/* ------------------------------------------------------------
   S3 — Kiểm vòng lặp KHI LƯU BOM (F3.1, US-QD-01 AC5)
   Câu hỏi: nếu thêm dòng "sản phẩm @thanhPhamId cần vật tư @vatTuId" thì có tạo vòng không?
   → Có vòng  ⇔  từ @vatTuId đi XUÔI theo các BOM đang hiệu lực mà quay lại được @thanhPhamId
                 (hoặc @vatTuId chính là @thanhPhamId).
   Trả về 0 dòng = an toàn; 1 dòng = có vòng, kèm đường đi bằng mã hàng để báo cho người dùng:
     'GT01-10014 → GT02-20001 → GT01-10014'
   Backend gọi cho TỪNG dòng vật tư trước khi lưu, trong cùng transaction.
   fn_BocTachBOM vẫn giữ chốt chống lặp riêng — phòng dữ liệu cũ đã lỡ có vòng từ trước.
   ------------------------------------------------------------ */
CREATE FUNCTION dbo.fn_VongLapBOM (@thanhPhamId INT, @vatTuId INT)
RETURNS TABLE
AS
RETURN
WITH BomHieuLuc AS (
    SELECT b.thanhPhamId, ct.vatTuId
    FROM dbo.DinhMucBOM b
    JOIN dbo.DinhMucBOM_ChiTiet ct ON ct.bomId = b.Id
    WHERE b.trangThai = 'DANG_SU_DUNG'
),
Duong AS (
    -- Neo: chính vật tư định thêm vào
    SELECT  hh.Id                                                        AS hangHoaId,
            CAST('/' + CAST(hh.Id AS VARCHAR(12)) + '/' AS VARCHAR(4000)) AS duongDiId,
            CAST(hh.maHangHoa AS NVARCHAR(4000))                         AS duongDiMa,
            0                                                            AS capDo
    FROM dbo.HangHoa hh
    WHERE hh.Id = @vatTuId
    UNION ALL
    -- Đi xuống vật tư của BOM đang hiệu lực; tới được sản phẩm gốc thì dừng nhánh đó
    SELECT  b.vatTuId,
            CAST(d.duongDiId + CAST(b.vatTuId AS VARCHAR(12)) + '/' AS VARCHAR(4000)),
            CAST(d.duongDiMa + N' → ' + hh.maHangHoa AS NVARCHAR(4000)),
            d.capDo + 1
    FROM Duong d
    JOIN BomHieuLuc b  ON b.thanhPhamId = d.hangHoaId
    JOIN dbo.HangHoa hh ON hh.Id = b.vatTuId
    WHERE d.hangHoaId <> @thanhPhamId                                    -- đã quay về gốc → dừng
      AND d.duongDiId NOT LIKE '%/' + CAST(b.vatTuId AS VARCHAR(12)) + '/%'   -- vòng cũ trong dữ liệu → dừng
)
SELECT TOP (1)
       (SELECT maHangHoa FROM dbo.HangHoa WHERE Id = @thanhPhamId) + N' → ' + d.duongDiMa AS duongDi
FROM Duong d
WHERE d.hangHoaId = @thanhPhamId
ORDER BY d.capDo;   -- báo đường ngắn nhất
GO

PRINT N'Đã tạo các hàm bóc tách BOM / MRP + kiểm vòng lặp.';
GO
