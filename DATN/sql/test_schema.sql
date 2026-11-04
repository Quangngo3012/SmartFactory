/* ============================================================
   QLSX Xưởng GT — Kiểm thử ràng buộc CSDL + thuật toán bóc tách
   Chạy SAU sample_data.sql. Mọi thay đổi bị ROLLBACK ở cuối → dữ liệu mẫu giữ nguyên.
     sqlcmd -S .\SQLEXPRESS -E -C -f 65001 -d QLSX_XuongGT -i test_schema.sql
   ------------------------------------------------------------
   Mỗi ca "PHẢI_CHẶN" chạy một lệnh sai nghiệp vụ → đạt nếu CSDL báo lỗi.
   Mỗi ca "PHẢI_CHO" chạy một lệnh hợp lệ   → đạt nếu KHÔNG lỗi.
   ============================================================ */

SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;   -- bắt buộc: bảng DinhMucBOM có filtered index (sqlcmd mặc định OFF)
SET ANSI_NULLS ON;
SET XACT_ABORT OFF;   -- lỗi ràng buộc chỉ huỷ câu lệnh, không huỷ cả transaction
BEGIN TRAN;

DECLARE @KQ TABLE (stt INT IDENTITY, ca NVARCHAR(200), mongDoi NVARCHAR(10), dat BIT, chiTiet NVARCHAR(400));
-- v5 (S4): tổ / kho là khoá ngoại — lấy Id theo mã trong dữ liệu mẫu
DECLARE @toMay INT = (SELECT Id FROM dbo.ToSanXuat WHERE maTo = 'TO-MAY'),
        @kho   INT = (SELECT Id FROM dbo.Kho WHERE maKho = 'KHO-DA');
DECLARE @loi NVARCHAR(400);

/* Macro thủ công: mỗi ca = 1 khối TRY/CATCH */

-- 1. Vai trò ngoài danh sách
BEGIN TRY INSERT dbo.NguoiDung (maNhanVien, hoTen, email, matKhau, vaiTro) VALUES ('X1', N'X', 'x1@x', 'h', 'GIAM_DOC');
  INSERT @KQ VALUES (N'Vai trò không hợp lệ (GIAM_DOC)', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Vai trò không hợp lệ (GIAM_DOC)', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 2. Trùng mã hàng hoá
BEGIN TRY INSERT dbo.HangHoa (maHangHoa, tenHangHoa, loaiHangHoa, donViTinh) VALUES ('GT05-50001', N'Trùng', 'VAT_TU', N'kg');
  INSERT @KQ VALUES (N'Trùng mã hàng hoá', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Trùng mã hàng hoá', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 3. Tồn kho âm
BEGIN TRY UPDATE dbo.TonKho SET soLuong = -1 WHERE hangHoaId = 5;
  INSERT @KQ VALUES (N'Tồn kho âm', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Tồn kho âm', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 4. Thẻ kho sai tính liên hoàn (xuất 10 mà tồn sau không giảm 10)
BEGIN TRY INSERT dbo.TheKho (hangHoaId, phieuId, loaiGiaoDich, soLuongGiaoDich, tonTruoc, tonSau, nguoiThucHien)
          VALUES (5, 1, 'XUAT', 10, 500, 495, 2);
  INSERT @KQ VALUES (N'Thẻ kho: tồn sau ≠ tồn trước − SL xuất', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Thẻ kho: tồn sau ≠ tồn trước − SL xuất', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 5. Thẻ kho đúng liên hoàn
BEGIN TRY INSERT dbo.TheKho (hangHoaId, phieuId, loaiGiaoDich, soLuongGiaoDich, tonTruoc, tonSau, nguoiThucHien)
          VALUES (5, 1, 'XUAT', 10, 500, 490, 2);
  INSERT @KQ VALUES (N'Thẻ kho: xuất 10 từ 500 còn 490', N'PHẢI_CHO', 1, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Thẻ kho: xuất 10 từ 500 còn 490', N'PHẢI_CHO', 0, ERROR_MESSAGE()); END CATCH;

-- 6. Định mức BOM = 0
BEGIN TRY INSERT dbo.DinhMucBOM_ChiTiet (bomId, vatTuId, soLuong) VALUES (1, 5, 0);
  INSERT @KQ VALUES (N'Định mức BOM = 0', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Định mức BOM = 0', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 7. Hao hụt 150%
BEGIN TRY INSERT dbo.DinhMucBOM_ChiTiet (bomId, vatTuId, soLuong, haoHut_PhanTram) VALUES (1, 5, 1, 150);
  INSERT @KQ VALUES (N'Hao hụt > 100%', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Hao hụt > 100%', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 8. BOM hiệu lực thứ 2 cho cùng thành phẩm
BEGIN TRY INSERT dbo.DinhMucBOM (thanhPhamId, trangThai) VALUES (1, 'DANG_SU_DUNG');
  INSERT @KQ VALUES (N'2 BOM đang hiệu lực cho 1 thành phẩm', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'2 BOM đang hiệu lực cho 1 thành phẩm', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 9. BOM cũ đã ngừng → được giữ thêm
BEGIN TRY INSERT dbo.DinhMucBOM (thanhPhamId, trangThai) VALUES (1, 'NGUNG_SU_DUNG');
  INSERT @KQ VALUES (N'Thêm BOM NGUNG_SU_DUNG cho thành phẩm đã có BOM', N'PHẢI_CHO', 1, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Thêm BOM NGUNG_SU_DUNG cho thành phẩm đã có BOM', N'PHẢI_CHO', 0, ERROR_MESSAGE()); END CATCH;

-- 10. Dòng cấu hình công ty thứ 2
BEGIN TRY INSERT dbo.CauHinhHeThong (Id) VALUES (2);
  INSERT @KQ VALUES (N'Cấu hình công ty dòng thứ 2 (singleton)', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Cấu hình công ty dòng thứ 2 (singleton)', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- Chuẩn bị: 1 lệnh SX + 1 phiếu xuất NVL để test QC / phiếu đề nghị
INSERT dbo.LenhSanXuat (maLenh, keHoachId, toSanXuatId, nguoiPhatLenh) VALUES ('LSX-TEST', 1, @toMay, 3);
DECLARE @lenh INT = SCOPE_IDENTITY();
INSERT dbo.PhieuDeNghi (maPhieu, loaiPhieu, nguoiTao, toSanXuatId, khoXuatId) VALUES ('PDNX-TEST', 'XUAT_NVL', 2, @toMay, @kho);
DECLARE @pdnx INT = SCOPE_IDENTITY();

-- 11. QC đầu vào gắn lệnh SX
BEGIN TRY INSERT dbo.KiemTraChatLuong (maKiemTra, loaiKiemDinh, nguoiKiem, lenhSanXuatId) VALUES ('QC-T1', 'DAU_VAO', 4, @lenh);
  INSERT @KQ VALUES (N'QC ĐẦU VÀO gắn lệnh sản xuất', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'QC ĐẦU VÀO gắn lệnh sản xuất', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 12. QC đầu ra gắn lệnh SX
BEGIN TRY INSERT dbo.KiemTraChatLuong (maKiemTra, loaiKiemDinh, nguoiKiem, lenhSanXuatId) VALUES ('QC-T2', 'DAU_RA', 4, @lenh);
  INSERT @KQ VALUES (N'QC ĐẦU RA gắn lệnh sản xuất', N'PHẢI_CHO', 1, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'QC ĐẦU RA gắn lệnh sản xuất', N'PHẢI_CHO', 0, ERROR_MESSAGE()); END CATCH;

-- 13. QC xuất kho thiếu phiếu đề nghị
BEGIN TRY INSERT dbo.KiemTraChatLuong (maKiemTra, loaiKiemDinh, nguoiKiem) VALUES ('QC-T3', 'XUAT_KHO', 4);
  INSERT @KQ VALUES (N'QC XUẤT KHO không chọn phiếu xuất NVL', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'QC XUẤT KHO không chọn phiếu xuất NVL', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 14. QC hàng trả lại kiểm xác suất
BEGIN TRY INSERT dbo.KiemTraChatLuong (maKiemTra, loaiKiemDinh, hinhThucKiem, nguoiKiem) VALUES ('QC-T4', 'HANG_TRA_LAI', 'XAC_SUAT', 4);
  INSERT @KQ VALUES (N'QC HÀNG TRẢ LẠI kiểm xác suất', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'QC HÀNG TRẢ LẠI kiểm xác suất', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 15. Dòng QC: số lỗi ≠ sửa lại + huỷ + trả NCC
DECLARE @qc INT = (SELECT Id FROM dbo.KiemTraChatLuong WHERE maKiemTra = 'QC-T2');
BEGIN TRY INSERT dbo.QC_ChiTiet (kiemTraId, hangHoaId, soLuongKiemTra, soLuongDat, soLuongSuaLai, soLuongHuy, soLuongLoi)
          VALUES (@qc, 1, 10, 7, 2, 1, 5);
  INSERT @KQ VALUES (N'Dòng QC: số lỗi ≠ sửa lại + huỷ + trả NCC', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Dòng QC: số lỗi ≠ sửa lại + huỷ + trả NCC', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 16. Phiếu trả lại SX thiếu phiếu xuất gốc
BEGIN TRY INSERT dbo.PhieuDeNghi (maPhieu, loaiPhieu, lyDo, nguoiTao, toSanXuatId, khoXuatId) VALUES ('PDTL-T1', 'TRA_LAI_SX', N'Lỗi bọt khí', 3, @toMay, @kho);
  INSERT @KQ VALUES (N'Phiếu TRẢ LẠI SX không có phiếu xuất gốc', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Phiếu TRẢ LẠI SX không có phiếu xuất gốc', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 17. Phiếu trả lại SX thiếu lý do
BEGIN TRY INSERT dbo.PhieuDeNghi (maPhieu, loaiPhieu, phieuXuatGocId, lyDo, nguoiTao, toSanXuatId, khoXuatId) VALUES ('PDTL-T2', 'TRA_LAI_SX', @pdnx, N'   ', 3, @toMay, @kho);
  INSERT @KQ VALUES (N'Phiếu TRẢ LẠI SX lý do để trống', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Phiếu TRẢ LẠI SX lý do để trống', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 18. Phiếu trả lại SX hợp lệ
BEGIN TRY INSERT dbo.PhieuDeNghi (maPhieu, loaiPhieu, phieuXuatGocId, lyDo, nguoiTao, toSanXuatId, khoXuatId) VALUES ('PDTL-T3', 'TRA_LAI_SX', @pdnx, N'Lỗi bọt khí', 3, @toMay, @kho);
  INSERT @KQ VALUES (N'Phiếu TRẢ LẠI SX đủ phiếu gốc + lý do', N'PHẢI_CHO', 1, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Phiếu TRẢ LẠI SX đủ phiếu gốc + lý do', N'PHẢI_CHO', 0, ERROR_MESSAGE()); END CATCH;

-- 19. Phiếu xuất bán lại gắn phiếu xuất gốc
BEGIN TRY INSERT dbo.PhieuDeNghi (maPhieu, loaiPhieu, phieuXuatGocId, nguoiTao, khoXuatId) VALUES ('PDXB-T1', 'XUAT_BAN', @pdnx, 2, @kho);
  INSERT @KQ VALUES (N'Phiếu XUẤT BÁN gắn phiếu xuất gốc', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Phiếu XUẤT BÁN gắn phiếu xuất gốc', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 20. Xoá hàng hoá đang dùng trong BOM / tồn kho
BEGIN TRY DELETE dbo.HangHoa WHERE Id = 5;
  INSERT @KQ VALUES (N'Xoá hàng hoá đang được tham chiếu', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Xoá hàng hoá đang được tham chiếu', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 21. Xoá BOM → dòng chi tiết tự xoá theo (ON DELETE CASCADE)
BEGIN TRY
  DECLARE @truoc INT = (SELECT COUNT(*) FROM dbo.DinhMucBOM_ChiTiet WHERE bomId = 4);
  DELETE dbo.DinhMucBOM WHERE Id = 4;
  DECLARE @sau INT = (SELECT COUNT(*) FROM dbo.DinhMucBOM_ChiTiet WHERE bomId = 4);
  INSERT @KQ VALUES (N'Xoá BOM kéo theo ' + CAST(@truoc AS NVARCHAR) + N' dòng chi tiết', N'PHẢI_CHO',
                     CASE WHEN @truoc > 0 AND @sau = 0 THEN 1 ELSE 0 END, NULL);
END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Xoá BOM kéo theo dòng chi tiết', N'PHẢI_CHO', 0, ERROR_MESSAGE()); END CATCH;

/* ---------- Thuật toán bóc tách ---------- */

-- 22. Kết quả kịch bản tồn khả dụng: KH2 phải mua thêm 88 kg keo
DECLARE @ds2 dbo.DanhSachSanXuat;
INSERT @ds2 VALUES (2, 60);
-- (BOM 4 vừa bị xoá ở ca 21 → dựng lại tạm trong transaction)
SET IDENTITY_INSERT dbo.DinhMucBOM ON;
INSERT dbo.DinhMucBOM (Id, thanhPhamId) VALUES (4, 4);
SET IDENTITY_INSERT dbo.DinhMucBOM OFF;
INSERT dbo.DinhMucBOM_ChiTiet (bomId, vatTuId, soLuong) VALUES (4, 5, 3), (4, 6, 0.04), (4, 7, 1.5), (4, 8, 2.5);
DECLARE @keo DECIMAL(18,4) = (SELECT canMuaThem FROM dbo.fn_NhuCauVatTu(@ds2, 0, NULL) WHERE vatTuId = 5);
INSERT @KQ VALUES (N'MRP: KH2 cần mua thêm keo = 180 − (500 − 408) = 88 kg', N'PHẢI_CHO',
                   CASE WHEN @keo = 88 THEN 1 ELSE 0 END, N'Thực tế: ' + CAST(@keo AS NVARCHAR));

-- 23. Chống vòng lặp: tạo BOM vòng tròn Phôi 135 → Lưng ghế 135 → Phôi 135 ...
INSERT dbo.DinhMucBOM_ChiTiet (bomId, vatTuId, soLuong) VALUES (4, 2, 1);   -- phôi chứa lại thành phẩm
BEGIN TRY
  DECLARE @soDong INT = (SELECT COUNT(*) FROM dbo.fn_BocTachBOM(@ds2, 0));
  INSERT @KQ VALUES (N'BOM vòng tròn không gây lặp vô hạn', N'PHẢI_CHO', 1, N'Trả về ' + CAST(@soDong AS NVARCHAR) + N' dòng');
END TRY
BEGIN CATCH INSERT @KQ VALUES (N'BOM vòng tròn không gây lặp vô hạn', N'PHẢI_CHO', 0, ERROR_MESSAGE()); END CATCH;

-- 24. Làm tròn: ĐVT rời rạc làm tròn LÊN, ĐVT đo lường giữ số lẻ
INSERT @KQ VALUES (N'Làm tròn: 2,1 Cái → 3 ; 2,1 Met → 2,1 ; 3,0000000001 Cái → 3', N'PHẢI_CHO',
   CASE WHEN dbo.fn_LamTronTheoDVT(2.1, N'Cái') = 3 AND dbo.fn_LamTronTheoDVT(2.1, N'Mét') = 2.1
             AND dbo.fn_LamTronTheoDVT(3.0000000001, N'Cái') = 3 THEN 1 ELSE 0 END, NULL);

-- 25. Hồi quy lỗi 2026-10-05: bảng hiển thị của KH1 (cấp 1) KHÔNG có keo, nhưng keo vẫn bị giữ chỗ
DECLARE @keoHienThi INT = (SELECT COUNT(*) FROM dbo.KHSX_VatTu WHERE keHoachId = 1 AND vatTuId = 5);
DECLARE @keoCamKet DECIMAL(18,4) = (SELECT daCamKet FROM dbo.fn_DaCamKet(NULL, 0) WHERE vatTuId = 5);
INSERT @KQ VALUES (N'KH1 lưu hiển thị cấp 1 (không có keo) vẫn giữ chỗ 408 kg keo', N'PHẢI_CHO',
                   CASE WHEN @keoHienThi = 0 AND @keoCamKet = 408 THEN 1 ELSE 0 END,
                   N'Dòng keo trong bảng hiển thị: ' + CAST(@keoHienThi AS NVARCHAR) + N', đã cam kết: ' + CAST(ISNULL(@keoCamKet, 0) AS NVARCHAR));

-- 26. Chế độ cấp 1: kho có 120 phôi, KH1 đã giữ 100 → lập thêm 50 lưng ghế 90 phải làm thêm 30 phôi
INSERT dbo.TonKho (hangHoaId, soLuong) VALUES (3, 120);
DECLARE @ds3 dbo.DanhSachSanXuat;
INSERT @ds3 VALUES (1, 50);
DECLARE @phoi DECIMAL(18,4) = (SELECT canMuaThem FROM dbo.fn_NhuCauVatTu(@ds3, 1, NULL) WHERE vatTuId = 3);
INSERT @KQ VALUES (N'Chế độ cấp 1: trừ phôi đã giữ chỗ theo bảng cấp 1', N'PHẢI_CHO',
                   CASE WHEN @phoi = 30 THEN 1 ELSE 0 END, N'Thực tế: ' + CAST(ISNULL(@phoi, -1) AS NVARCHAR));

/* ---------- Phiên bản 3: S3 kiểm vòng lặp BOM khi lưu ---------- */
-- Ca 23 ở trên đã chèn dòng vòng (BOM 4 chứa Id 2) → bỏ đi để kiểm trên dữ liệu sạch
DELETE dbo.DinhMucBOM_ChiTiet WHERE bomId = 4 AND vatTuId = 2;

-- 27. Phôi 135 (4) thêm vật tư Lưng ghế 135 (2) — mà Lưng ghế 135 đã chứa Phôi 135 → vòng 2 bước
DECLARE @vong NVARCHAR(4000) = (SELECT duongDi FROM dbo.fn_VongLapBOM(4, 2));
INSERT @KQ VALUES (N'Vòng BOM 2 bước: Phôi 135 → Lưng ghế 135 → Phôi 135', N'PHẢI_CHẶN',
                   CASE WHEN @vong = N'GT03-DEMO2 → GT01-10014 → GT03-DEMO2' THEN 1 ELSE 0 END, ISNULL(@vong, N'(không phát hiện)'));

-- 28. Sản phẩm tự chứa chính nó
SET @vong = (SELECT duongDi FROM dbo.fn_VongLapBOM(2, 2));
INSERT @KQ VALUES (N'Vòng BOM: sản phẩm tự chứa chính nó', N'PHẢI_CHẶN',
                   CASE WHEN @vong = N'GT01-10014 → GT01-10014' THEN 1 ELSE 0 END, ISNULL(@vong, N'(không phát hiện)'));

-- 29. Vòng 3 bước: Keo (5) thêm Lưng ghế 90 (1) — Lưng ghế 90 → Phôi 90 → Keo
SET @vong = (SELECT duongDi FROM dbo.fn_VongLapBOM(5, 1));
INSERT @KQ VALUES (N'Vòng BOM 3 bước: Keo → Lưng ghế 90 → Phôi 90 → Keo', N'PHẢI_CHẶN',
                   CASE WHEN @vong = N'GT05-50001 → GT01-10004 → GT03-50001 → GT05-50001' THEN 1 ELSE 0 END, ISNULL(@vong, N'(không phát hiện)'));

-- 30. Không báo nhầm: vật tư dùng chung ở nhiều BOM (Keo) không phải là vòng
INSERT @KQ VALUES (N'Không báo nhầm: Lưng ghế 90 thêm Phôi 135 / Lưng ghế 135 thêm Keo dùng chung', N'PHẢI_CHO',
                   CASE WHEN NOT EXISTS (SELECT 1 FROM dbo.fn_VongLapBOM(1, 4))
                         AND NOT EXISTS (SELECT 1 FROM dbo.fn_VongLapBOM(2, 5)) THEN 1 ELSE 0 END, NULL);

/* ---------- Phiên bản 3: S1 sinh mã bằng SEQUENCE ---------- */
-- Lưu ý: SEQUENCE KHÔNG bị ROLLBACK cuối file trả lại → chạy test nhiều lần số sẽ tăng dần;
-- vì vậy chỉ kiểm định dạng và tính liên tiếp, không kiểm con số cụ thể.
DECLARE @ma1 NVARCHAR(30), @ma2 NVARCHAR(30);

-- 31. Hai lần gọi liên tiếp → hai mã liên tiếp, đúng định dạng PDNX-dddd
EXEC dbo.sp_SinhMa 'PDNX', @ma1 OUTPUT;
EXEC dbo.sp_SinhMa 'PDNX', @ma2 OUTPUT;
INSERT @KQ VALUES (N'sp_SinhMa: 2 lần gọi → 2 mã liên tiếp dạng PDNX-dddd', N'PHẢI_CHO',
                   CASE WHEN @ma1 LIKE N'PDNX-[0-9][0-9][0-9][0-9]%'
                         AND CAST(SUBSTRING(@ma2, 6, 12) AS INT) = CAST(SUBSTRING(@ma1, 6, 12) AS INT) + 1 THEN 1 ELSE 0 END,
                   @ma1 + N', ' + @ma2);

-- 32. Xoá chứng từ rồi tạo mới → KHÔNG trùng mã đã xoá (lỗi của cách "đếm + 1")
EXEC dbo.sp_SinhMa 'KHSX', @ma1 OUTPUT;
INSERT dbo.KeHoachSanXuat (maKeHoach, toSanXuatId, nguoiLap) VALUES (@ma1, @toMay, 3);
DELETE dbo.KeHoachSanXuat WHERE maKeHoach = @ma1;
EXEC dbo.sp_SinhMa 'KHSX', @ma2 OUTPUT;
BEGIN TRY INSERT dbo.KeHoachSanXuat (maKeHoach, toSanXuatId, nguoiLap) VALUES (@ma2, @toMay, 3);
  INSERT @KQ VALUES (N'Xoá kế hoạch rồi lập mới → mã mới khác mã đã xoá', N'PHẢI_CHO',
                     CASE WHEN @ma1 <> @ma2 THEN 1 ELSE 0 END, N'Đã xoá ' + @ma1 + N', mới ' + @ma2); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Xoá kế hoạch rồi lập mới → mã mới khác mã đã xoá', N'PHẢI_CHO', 0, ERROR_MESSAGE()); END CATCH;

-- 33. Loại mã không khai báo → báo lỗi, không sinh bừa
BEGIN TRY EXEC dbo.sp_SinhMa 'XYZ', @ma1 OUTPUT;
  INSERT @KQ VALUES (N'sp_SinhMa với loại mã không có trong danh mục', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'sp_SinhMa với loại mã không có trong danh mục', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 34. Đồng bộ sau khi chuyển dữ liệu cũ: đã có PDXB-0957 → mã kế tiếp phải là PDXB-0958
INSERT dbo.PhieuDeNghi (maPhieu, loaiPhieu, nguoiTao, khoXuatId) VALUES ('PDXB-0957', 'XUAT_BAN', 2, @kho);
EXEC dbo.sp_DongBoSequence;
EXEC dbo.sp_SinhMa 'PDXB', @ma1 OUTPUT;
INSERT @KQ VALUES (N'sp_DongBoSequence: có PDXB-0957 → mã mới PDXB-0958', N'PHẢI_CHO',
                   CASE WHEN @ma1 = N'PDXB-0958' THEN 1 ELSE 0 END, N'Thực tế: ' + @ma1);

/* ---------- Phiên bản 3: S2 đơn giá trên phiếu đề nghị ---------- */
-- 35. Đơn giá âm bị chặn
BEGIN TRY INSERT dbo.PhieuDeNghi_ChiTiet (phieuId, hangHoaId, slCan, donGia) VALUES (@pdnx, 5, 10, -1000);
  INSERT @KQ VALUES (N'Phiếu đề nghị: đơn giá âm', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Phiếu đề nghị: đơn giá âm', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 36. Dòng phiếu xuất không ghi đơn giá → mặc định 0 (xuất theo giá bình quân)
DECLARE @idDong INT;
BEGIN TRY INSERT dbo.PhieuDeNghi_ChiTiet (phieuId, hangHoaId, slCan) VALUES (@pdnx, 5, 10);
  SET @idDong = SCOPE_IDENTITY();
  INSERT @KQ VALUES (N'Phiếu đề nghị xuất: không ghi đơn giá → mặc định 0', N'PHẢI_CHO',
                     CASE WHEN (SELECT donGia FROM dbo.PhieuDeNghi_ChiTiet WHERE Id = @idDong) = 0 THEN 1 ELSE 0 END, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Phiếu đề nghị xuất: không ghi đơn giá → mặc định 0', N'PHẢI_CHO', 0, ERROR_MESSAGE()); END CATCH;

/* ---------- Phiên bản 4: S5 tách loại phiếu KHAC → NHAP_KHAC / XUAT_KHAC ---------- */
-- 37. Loại cũ 'KHAC' (mơ hồ nhập hay xuất) không còn hợp lệ
BEGIN TRY INSERT dbo.PhieuNhapXuat (maPhieu, loaiPhieu, nguoiThucHien) VALUES ('PX-T-37', 'KHAC', 1);
  INSERT @KQ VALUES (N'Phiếu kho loại KHAC (mơ hồ nhập / xuất)', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Phiếu kho loại KHAC (mơ hồ nhập / xuất)', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 38. Nhập khác / xuất khác là hai loại riêng
BEGIN TRY INSERT dbo.PhieuNhapXuat (maPhieu, loaiPhieu, nguoiThucHien) VALUES ('PN-T-38', 'NHAP_KHAC', 1), ('PX-T-38', 'XUAT_KHAC', 1);
  INSERT @KQ VALUES (N'Phiếu kho NHAP_KHAC và XUAT_KHAC', N'PHẢI_CHO', 1, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Phiếu kho NHAP_KHAC và XUAT_KHAC', N'PHẢI_CHO', 0, ERROR_MESSAGE()); END CATCH;

/* ---------- Phiên bản 5: S4 tổ sản xuất / kho là khoá ngoại ---------- */
-- 39. Xoá tổ đang được kế hoạch / lệnh / mặt hàng dùng → CSDL chặn (trước đây lưu tên: xoá được, chứng từ cũ trỏ vào tên không còn)
BEGIN TRY DELETE dbo.ToSanXuat WHERE Id = @toMay;
  INSERT @KQ VALUES (N'Xoá tổ sản xuất đang được dùng', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Xoá tổ sản xuất đang được dùng', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 40. Kế hoạch trỏ tới tổ không tồn tại → chặn
BEGIN TRY INSERT dbo.KeHoachSanXuat (maKeHoach, toSanXuatId, nguoiLap) VALUES ('KHSX-T40', 999999, 3);
  INSERT @KQ VALUES (N'Kế hoạch gắn tổ không tồn tại', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Kế hoạch gắn tổ không tồn tại', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 41. Phiếu xuất NVL không ghi tổ nhận hàng → chặn (CK_PDN_toBatBuoc)
BEGIN TRY INSERT dbo.PhieuDeNghi (maPhieu, loaiPhieu, nguoiTao, khoXuatId) VALUES ('PDNX-T41', 'XUAT_NVL', 3, @kho);
  INSERT @KQ VALUES (N'Phiếu xuất NVL không có tổ', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Phiếu xuất NVL không có tổ', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 42. Điều chuyển: thiếu kho nhập / kho nhập trùng kho xuất → chặn (CK_PDN_khoNhap)
BEGIN TRY INSERT dbo.PhieuDeNghi (maPhieu, loaiPhieu, nguoiTao, khoXuatId, khoNhapId) VALUES ('PDDC-T42', 'XUAT_DIEU_CHUYEN', 2, @kho, @kho);
  INSERT @KQ VALUES (N'Điều chuyển sang chính kho xuất', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Điều chuyển sang chính kho xuất', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 43. Điều chuyển sang kho khác → cho
INSERT dbo.Kho (maKho, tenKho) VALUES ('KHO-T43', N'Kho thử 43');
BEGIN TRY INSERT dbo.PhieuDeNghi (maPhieu, loaiPhieu, nguoiTao, khoXuatId, khoNhapId) VALUES ('PDDC-T43', 'XUAT_DIEU_CHUYEN', 2, @kho, SCOPE_IDENTITY());
  INSERT @KQ VALUES (N'Điều chuyển sang kho khác', N'PHẢI_CHO', 1, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Điều chuyển sang kho khác', N'PHẢI_CHO', 0, ERROR_MESSAGE()); END CATCH;

/* ---------- v6 (Q3): vai trò tổ trưởng ---------- */
-- 44. Tổ trưởng không gắn tổ → chặn (CK_NguoiDung_toTruong)
BEGIN TRY INSERT dbo.NguoiDung (maNhanVien, hoTen, email, matKhau, vaiTro) VALUES ('T44', N'Tổ trưởng thiếu tổ', 't44@x', 'h', 'TO_TRUONG');
  INSERT @KQ VALUES (N'Tổ trưởng không gắn tổ', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Tổ trưởng không gắn tổ', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 45. Vai trò khác mà gắn tổ → chặn (tổ chỉ dùng để giới hạn phạm vi của tổ trưởng)
BEGIN TRY INSERT dbo.NguoiDung (maNhanVien, hoTen, email, matKhau, vaiTro, toSanXuatId) VALUES ('T45', N'Thủ kho gắn tổ', 't45@x', 'h', 'THU_KHO', @toMay);
  INSERT @KQ VALUES (N'Thủ kho gắn tổ', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Thủ kho gắn tổ', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 46. Tổ trưởng gắn đúng một tổ → cho
INSERT dbo.ToSanXuat (maTo, tenTo) VALUES ('TO-T46', N'Tổ thử 46');
DECLARE @to46 INT = SCOPE_IDENTITY();
BEGIN TRY INSERT dbo.NguoiDung (maNhanVien, hoTen, email, matKhau, vaiTro, toSanXuatId) VALUES ('T46', N'Tổ trưởng 46', 't46@x', 'h', 'TO_TRUONG', @to46);
  INSERT @KQ VALUES (N'Tổ trưởng gắn tổ', N'PHẢI_CHO', 1, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Tổ trưởng gắn tổ', N'PHẢI_CHO', 0, ERROR_MESSAGE()); END CATCH;

-- 47. Xoá tổ đang có tổ trưởng → chặn (FK_NguoiDung_To)
BEGIN TRY DELETE dbo.ToSanXuat WHERE Id = @to46;
  INSERT @KQ VALUES (N'Xoá tổ đang có tổ trưởng', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Xoá tổ đang có tổ trưởng', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

/* ---------- v7: huỷ phiếu kho bằng phiếu đảo (US-AD-06) ---------- */
DECLARE @goc INT = (SELECT Id FROM dbo.PhieuNhapXuat WHERE maPhieu = 'PN-DEMO-0001');
-- 48. Phiếu đảo đứng một mình, không trỏ phiếu bị huỷ → chặn (CK_PNX_dao)
BEGIN TRY INSERT dbo.PhieuNhapXuat (maPhieu, loaiPhieu, nguoiThucHien) VALUES ('PX-T48', 'XUAT_DAO', 1);
  INSERT @KQ VALUES (N'Phiếu đảo không có phiếu gốc', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Phiếu đảo không có phiếu gốc', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 49. Phiếu thường (nhập mua) mà trỏ phiếu gốc → chặn (CK_PNX_dao)
BEGIN TRY INSERT dbo.PhieuNhapXuat (maPhieu, loaiPhieu, nguoiThucHien, phieuGocId) VALUES ('PN-T49', 'NHAP_MUA', 2, @goc);
  INSERT @KQ VALUES (N'Phiếu thường trỏ phiếu gốc', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Phiếu thường trỏ phiếu gốc', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 50. Phiếu xuất đảo huỷ phiếu nhập PN-DEMO-0001 → cho
BEGIN TRY INSERT dbo.PhieuNhapXuat (maPhieu, loaiPhieu, nguoiThucHien, phieuGocId) VALUES ('PX-T50', 'XUAT_DAO', 1, @goc);
  INSERT @KQ VALUES (N'Phiếu đảo huỷ phiếu nhập', N'PHẢI_CHO', 1, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Phiếu đảo huỷ phiếu nhập', N'PHẢI_CHO', 0, ERROR_MESSAGE()); END CATCH;

-- 51. Huỷ CÙNG phiếu đó lần thứ hai → chặn (UX_PNX_PhieuGoc — hai người bấm Huỷ cùng lúc)
BEGIN TRY INSERT dbo.PhieuNhapXuat (maPhieu, loaiPhieu, nguoiThucHien, phieuGocId) VALUES ('PX-T51', 'XUAT_DAO', 1, @goc);
  INSERT @KQ VALUES (N'Huỷ một phiếu hai lần', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Huỷ một phiếu hai lần', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

-- 52. Phiếu đảo trỏ chính nó → chặn (CK_PNX_khacGoc). Tạo phiếu trước rồi sửa cho nó trỏ về mình: khoá ngoại thoả
--     (phiếu có thật) nên chỉ CHECK chặn được — đoán trước Id bằng IDENT_CURRENT thì bị khoá ngoại chặn, sai lý do
INSERT dbo.PhieuNhapXuat (maPhieu, loaiPhieu, nguoiThucHien) VALUES ('PN-T52', 'NHAP_KHAC', 1);
DECLARE @t52 INT = SCOPE_IDENTITY();
BEGIN TRY UPDATE dbo.PhieuNhapXuat SET loaiPhieu = 'NHAP_DAO', phieuGocId = @t52 WHERE Id = @t52;
  INSERT @KQ VALUES (N'Phiếu đảo tự huỷ chính nó', N'PHẢI_CHẶN', 0, NULL); END TRY
BEGIN CATCH INSERT @KQ VALUES (N'Phiếu đảo tự huỷ chính nó', N'PHẢI_CHẶN', 1, ERROR_MESSAGE()); END CATCH;

ROLLBACK;   -- trả CSDL về đúng dữ liệu mẫu

/* ---------- Báo cáo ---------- */
SELECT stt, CASE WHEN dat = 1 THEN N'ĐẠT' ELSE N'*** HỎNG ***' END AS ketQua, mongDoi, ca,
       LEFT(ISNULL(chiTiet, ''), 200) AS chiTiet
FROM @KQ ORDER BY stt;

SELECT COUNT(*) AS tongCa, SUM(CAST(dat AS INT)) AS soDat FROM @KQ;
GO
