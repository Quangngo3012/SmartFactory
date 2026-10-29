// MRP — bóc tách nhu cầu vật tư theo tồn khả dụng (SRS D3, Bước 5 F3.2, F3.3).
// Thuật toán KHÔNG viết lại bằng JS: gọi các hàm SQL trong DATN/sql/bom_mrp.sql (CTE đệ quy, đã kiểm thử ở test_schema.sql).
//
// Các hàm SQL nhận danh sách thành phẩm kiểu bảng dbo.DanhSachSanXuat — Sequelize không truyền được kiểu này, nên gửi
// MỘT chuỗi JSON (vẫn là tham số, không nối chuỗi SQL) rồi tách ra trong SQL bằng OPENJSON. Không phải đổi CSDL.
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';

const KHAI_BAO_DS = `
  DECLARE @ds dbo.DanhSachSanXuat;
  INSERT @ds (thanhPhamId, soLuong)
  SELECT thanhPhamId, soLuong FROM OPENJSON(:ds) WITH (thanhPhamId INT '$.thanhPhamId', soLuong DECIMAL(18,4) '$.soLuong');`;

const thamSo = (danhSach) => JSON.stringify(danhSach.map(({ thanhPhamId, soLuong }) => ({ thanhPhamId, soLuong })));

// F3.2 — bảng nhu cầu: cần · tồn · đã cam kết · khả dụng · cần mua; thiếu nhiều nhất xếp đầu (US-QD-02 AC4)
export async function bocTach(danhSach, { chiCapMot, boQuaKeHoachId = null, transaction } = {}) {
  const dong = await sequelize.query(`${KHAI_BAO_DS}
    SELECT nc.vatTuId, nc.maHangHoa, nc.tenHangHoa, nc.donViTinh, hh.loaiHangHoa,
           nc.tongCanThiet, nc.tonVatLy AS tonKhoHienTai, nc.daCamKet, nc.tonKhaDung, nc.canMuaThem
    FROM dbo.fn_NhuCauVatTu(@ds, :chiCapMot, :boQua) nc
    JOIN dbo.HangHoa hh ON hh.Id = nc.vatTuId
    ORDER BY nc.canMuaThem DESC, nc.maHangHoa`, {
    replacements: { ds: thamSo(danhSach), chiCapMot: chiCapMot ? 1 : 0, boQua: boQuaKeHoachId },
    type: QueryTypes.SELECT,
    transaction,
  });
  return dong.map(({ vatTuId, maHangHoa, tenHangHoa, donViTinh, loaiHangHoa, ...so }) => ({
    vatTuId, vatTu: { id: vatTuId, maHangHoa, tenHangHoa, donViTinh, loaiHangHoa }, ...so,
  }));
}

// US-QD-02 AC6 — dữ liệu BOM CŨ lỡ có vòng lặp (lưu mới thì F3.1 đã chặn): fn_BocTachBOM tự dừng nhánh lặp;
// hàm này chỉ tìm các vòng đó để BÁO cho người dùng + ghi log, thay vì im lặng cho kết quả thiếu.
export async function timVongLap(danhSach, { transaction } = {}) {
  const dong = await sequelize.query(`${KHAI_BAO_DS}
    WITH BomHieuLuc AS (
      SELECT b.thanhPhamId, ct.vatTuId FROM dbo.DinhMucBOM b
      JOIN dbo.DinhMucBOM_ChiTiet ct ON ct.bomId = b.Id WHERE b.trangThai = 'DANG_SU_DUNG'
    ), Cay AS (
      SELECT y.thanhPhamId AS hangHoaId, CAST('/' + CAST(y.thanhPhamId AS VARCHAR(12)) + '/' AS VARCHAR(4000)) AS duongDi,
             CAST(hh.maHangHoa AS NVARCHAR(4000)) AS duongDiMa
      FROM @ds y JOIN dbo.HangHoa hh ON hh.Id = y.thanhPhamId
      UNION ALL
      SELECT b.vatTuId, CAST(c.duongDi + CAST(b.vatTuId AS VARCHAR(12)) + '/' AS VARCHAR(4000)),
             CAST(c.duongDiMa + N' → ' + hh.maHangHoa AS NVARCHAR(4000))
      FROM Cay c JOIN BomHieuLuc b ON b.thanhPhamId = c.hangHoaId JOIN dbo.HangHoa hh ON hh.Id = b.vatTuId
      WHERE c.duongDi NOT LIKE '%/' + CAST(b.vatTuId AS VARCHAR(12)) + '/%'
    )
    SELECT DISTINCT c.duongDiMa + N' → ' + hh.maHangHoa AS vongLap  -- cạnh quay lại một mã đã có trên nhánh
    FROM Cay c JOIN BomHieuLuc b ON b.thanhPhamId = c.hangHoaId JOIN dbo.HangHoa hh ON hh.Id = b.vatTuId
    WHERE c.duongDi LIKE '%/' + CAST(b.vatTuId AS VARCHAR(12)) + '/%'`, {
    replacements: { ds: thamSo(danhSach) }, type: QueryTypes.SELECT, transaction,
  });
  return dong.map((d) => d.vongLap);
}

// F3.3 — lưu nhu cầu của MỘT kế hoạch (trong transaction của người gọi). Máy chủ tự bóc tách, không dùng bảng trình duyệt gửi:
//   KHSX_NhuCau: CẢ HAI cấp (CAP_1 + NVL_GOC) — nguồn duy nhất để tính "đã cam kết" cho các kế hoạch khác
//   KHSX_VatTu : bảng hiển thị theo chế độ người lập chọn
// Mọi phép tính bỏ qua chính kế hoạch này (@boQua = :kh) để nó không tự giữ chỗ cho chính nó.
export async function luuNhuCauKeHoach(keHoachId, danhSach, chiCapMot, transaction) {
  await sequelize.query(`${KHAI_BAO_DS}
    DELETE dbo.KHSX_ThanhPham WHERE keHoachId = :kh;
    DELETE dbo.KHSX_NhuCau    WHERE keHoachId = :kh;
    DELETE dbo.KHSX_VatTu     WHERE keHoachId = :kh;
    INSERT dbo.KHSX_ThanhPham (keHoachId, thanhPhamId, soLuongSanXuat) SELECT :kh, thanhPhamId, soLuong FROM @ds;
    INSERT dbo.KHSX_NhuCau (keHoachId, cap, vatTuId, tongCanThiet)
      SELECT :kh, 'CAP_1', vatTuId, tongCanThiet FROM dbo.fn_NhuCauVatTu(@ds, 1, :kh);
    INSERT dbo.KHSX_NhuCau (keHoachId, cap, vatTuId, tongCanThiet)
      SELECT :kh, 'NVL_GOC', vatTuId, tongCanThiet FROM dbo.fn_NhuCauVatTu(@ds, 0, :kh);
    INSERT dbo.KHSX_VatTu (keHoachId, vatTuId, tongCanThiet, tonKhoHienTai, daCamKet, tonKhaDung, canMuaThem)
      SELECT :kh, vatTuId, tongCanThiet, tonVatLy, daCamKet, tonKhaDung, canMuaThem FROM dbo.fn_NhuCauVatTu(@ds, :chiCapMot, :kh);`, {
    replacements: { ds: thamSo(danhSach), kh: keHoachId, chiCapMot: chiCapMot ? 1 : 0 }, transaction,
  });
}

// F3.4 — kế hoạch cũ (chuyển từ dữ liệu cũ) chưa có nhu cầu 2 cấp thì bổ sung khi mở lại; không đụng bảng hiển thị
export async function damBaoNhuCau(keHoachId, transaction) {
  await sequelize.query(`
    IF NOT EXISTS (SELECT 1 FROM dbo.KHSX_NhuCau WHERE keHoachId = :kh)
    BEGIN
      DECLARE @ds dbo.DanhSachSanXuat;
      INSERT @ds SELECT thanhPhamId, soLuongSanXuat FROM dbo.KHSX_ThanhPham WHERE keHoachId = :kh;
      INSERT dbo.KHSX_NhuCau (keHoachId, cap, vatTuId, tongCanThiet)
        SELECT :kh, 'CAP_1', vatTuId, tongCanThiet FROM dbo.fn_NhuCauVatTu(@ds, 1, :kh)
        UNION ALL
        SELECT :kh, 'NVL_GOC', vatTuId, tongCanThiet FROM dbo.fn_NhuCauVatTu(@ds, 0, :kh);
    END`, { replacements: { kh: keHoachId }, transaction });
}
