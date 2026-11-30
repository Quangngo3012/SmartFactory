# Từ điển dữ liệu — CSDL `SmartFactory` (SQL Server)

> **Sinh tự động** từ catalog SQL Server bằng `DATN/diagrams/gen-erd.mjs` — không sửa tay; sửa `sql/schema.sql` rồi chạy lại.
> 24 bảng · 46 khoá ngoại · 51 ràng buộc CHECK · 15 ràng buộc UNIQUE.

Ký hiệu cột **Khoá**: PK = khoá chính · FK = khoá ngoại · UK = duy nhất.

## 1. Bảng `DanhMucMa`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `loai` | NVARCHAR(10) |  | PK |  | Loại mã = tiền tố (KHSX, LS, PDNX…) (= tiền tố mã) |
| 2 | `tenSequence` | SYSNAME |  | UK |  | Tên SEQUENCE cấp số cho loại mã này |
| 3 | `doDai` | TINYINT |  |  |  | Số chữ số phần số (đệm 0 bên trái) |
| 4 | `bang` | SYSNAME |  |  |  | Bảng chứa mã (để đồng bộ khi chuyển dữ liệu) |
| 5 | `cot` | SYSNAME |  |  |  | Cột chứa mã |
| 6 | `moTa` | NVARCHAR(200) |  |  |  | Mô tả |

**Ràng buộc:**
- `CK_DanhMucMa_doDai`: `(doDai>=(3) AND doDai<=(8))`
- `UQ_DanhMucMa_seq`: UNIQUE (tenSequence)

## 2. Bảng `NguoiDung`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT IDENTITY |  | PK |  | Khoá chính, tự tăng |
| 2 | `maNhanVien` | NVARCHAR(20) |  | UK |  | Mã nhân viên (đăng nhập hiển thị) |
| 3 | `hoTen` | NVARCHAR(100) |  |  |  | Họ và tên |
| 4 | `email` | NVARCHAR(100) |  | UK |  | Email |
| 5 | `matKhau` | NVARCHAR(255) |  |  |  | Mật khẩu (bcrypt hash (60 ký tự)) |
| 6 | `vaiTro` | NVARCHAR(20) |  |  | `'THU_KHO'` | Vai trò phân quyền |
| 7 | `toSanXuatId` | INT | ✓ | FK |  | Tổ sản xuất phụ trách (tổ của tổ trưởng — v6) → `ToSanXuat.Id` |
| 8 | `trangThai` | NVARCHAR(20) |  |  | `'HoatDong'` | Trạng thái |
| 9 | `createdAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm tạo bản ghi |
| 10 | `updatedAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm cập nhật gần nhất |

**Ràng buộc:**
- `CK_NguoiDung_toTruong`: `(vaiTro='TO_TRUONG' AND toSanXuatId IS NOT NULL OR vaiTro<>'TO_TRUONG' AND toSanXuatId IS NULL)`
- `CK_NguoiDung_trangThai`: `(trangThai='TamKhoa' OR trangThai='HoatDong')`
- `CK_NguoiDung_vaiTro`: `(vaiTro='TO_TRUONG' OR vaiTro='QA_QC' OR vaiTro='QUAN_DOC' OR vaiTro='THU_KHO' OR vaiTro='ADMIN')`
- `UQ_NguoiDung_email`: UNIQUE (email)
- `UQ_NguoiDung_ma`: UNIQUE (maNhanVien)

## 3. Bảng `HangHoa`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT IDENTITY |  | PK |  | Khoá chính, tự tăng |
| 2 | `maHangHoa` | NVARCHAR(50) |  | UK |  | Mã hàng hoá |
| 3 | `tenHangHoa` | NVARCHAR(300) |  |  |  | Tên hàng hoá |
| 4 | `loaiHangHoa` | NVARCHAR(20) |  |  |  | Loại: vật tư / bán thành phẩm / thành phẩm |
| 5 | `donViTinh` | NVARCHAR(30) |  |  |  | Đơn vị tính tồn kho (đơn vị TỒN KHO (đơn vị cơ sở)) |
| 6 | `quyCach` | NVARCHAR(300) |  |  | `''` | Quy cách |
| 7 | `toSanXuatId` | INT | ✓ | FK |  | Tổ sản xuất phụ trách (tuỳ chọn — S4) → `ToSanXuat.Id` |
| 8 | `tonToiThieu` | DECIMAL(18,4) |  |  | `0` | Mức tồn tối thiểu để cảnh báo |
| 9 | `giaVon` | DECIMAL(18,4) |  |  | `0` | Giá vốn định mức (giá vốn ĐỊNH MỨC) |
| 10 | `donViMua` | NVARCHAR(30) |  |  | `''` | Đơn vị mua |
| 11 | `kieuQuyDoi` | NVARCHAR(20) |  |  | `'KHONG'` | Kiểu quy đổi đơn vị mua |
| 12 | `heSoQuyDoi` | DECIMAL(18,4) |  |  | `0` | Hệ số quy đổi (CO_DINH) (chỉ dùng khi CO_DINH) |
| 13 | `createdAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm tạo bản ghi |
| 14 | `updatedAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm cập nhật gần nhất |

**Ràng buộc:**
- `CK_HangHoa_giaVon`: `(giaVon>=(0))`
- `CK_HangHoa_heSo`: `(heSoQuyDoi>=(0))`
- `CK_HangHoa_kieuQD`: `(kieuQuyDoi='BIEN_THIEN' OR kieuQuyDoi='CO_DINH' OR kieuQuyDoi='KHONG')`
- `CK_HangHoa_loai`: `(loaiHangHoa='THANH_PHAM' OR loaiHangHoa='BAN_THANH_PHAM' OR loaiHangHoa='VAT_TU')`
- `CK_HangHoa_tonTT`: `(tonToiThieu>=(0))`
- `UQ_HangHoa_ma`: UNIQUE (maHangHoa)

## 4. Bảng `Kho`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT IDENTITY |  | PK |  | Khoá chính, tự tăng |
| 2 | `maKho` | NVARCHAR(20) |  | UK |  | Mã kho (ứng dụng tự UPPER) |
| 3 | `tenKho` | NVARCHAR(150) |  |  |  | Tên kho |
| 4 | `diaChi` | NVARCHAR(255) |  |  | `''` | Địa chỉ |
| 5 | `moTa` | NVARCHAR(255) |  |  | `''` | Mô tả |
| 6 | `trangThai` | BIT |  |  | `1` | Trạng thái |
| 7 | `createdAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm tạo bản ghi |
| 8 | `updatedAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm cập nhật gần nhất |

**Ràng buộc:**
- `UQ_Kho_ma`: UNIQUE (maKho)

## 5. Bảng `DoiTac`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT IDENTITY |  | PK |  | Khoá chính, tự tăng |
| 2 | `maDoiTac` | NVARCHAR(50) |  | UK |  | Mã đối tác |
| 3 | `tenDoiTac` | NVARCHAR(200) |  |  |  | Tên đối tác |
| 4 | `loaiDoiTac` | NVARCHAR(20) |  |  |  | Loại: nhà cung cấp / đại lý / khách lẻ |
| 5 | `soDienThoai` | NVARCHAR(30) | ✓ |  |  | Số điện thoại |
| 6 | `diaChi` | NVARCHAR(255) | ✓ |  |  | Địa chỉ |
| 7 | `email` | NVARCHAR(100) | ✓ |  |  | Email |
| 8 | `ghiChu` | NVARCHAR(500) | ✓ |  |  | Ghi chú |
| 9 | `trangThai` | BIT |  |  | `1` | Trạng thái |
| 10 | `createdAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm tạo bản ghi |
| 11 | `updatedAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm cập nhật gần nhất |

**Ràng buộc:**
- `CK_DoiTac_loai`: `(loaiDoiTac='KHACH_LE' OR loaiDoiTac='DAI_LY' OR loaiDoiTac='NCC')`
- `UQ_DoiTac_ma`: UNIQUE (maDoiTac)

## 6. Bảng `ToSanXuat`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT IDENTITY |  | PK |  | Khoá chính, tự tăng |
| 2 | `maTo` | NVARCHAR(20) |  | UK |  | Mã tổ sản xuất |
| 3 | `tenTo` | NVARCHAR(150) |  |  |  | Tên tổ sản xuất |
| 4 | `moTa` | NVARCHAR(255) | ✓ |  |  | Mô tả |
| 5 | `trangThai` | BIT |  |  | `1` | Trạng thái |
| 6 | `createdAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm tạo bản ghi |
| 7 | `updatedAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm cập nhật gần nhất |

**Ràng buộc:**
- `UQ_ToSX_ma`: UNIQUE (maTo)

## 7. Bảng `CauHinhHeThong`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT |  | PK | `1` | Khoá chính, tự tăng |
| 2 | `tenCongTy` | NVARCHAR(200) |  |  | `'CÔNG TY TNHH GIA THÁI'` | Tên công ty (in trên phiếu) |
| 3 | `maSoThue` | NVARCHAR(30) |  |  | `''` | Mã số thuế |
| 4 | `diaChi` | NVARCHAR(255) |  |  | `''` | Địa chỉ |
| 5 | `soDienThoai` | NVARCHAR(30) |  |  | `''` | Số điện thoại |
| 6 | `email` | NVARCHAR(100) |  |  | `''` | Email |
| 7 | `website` | NVARCHAR(150) |  |  | `''` | Website |
| 8 | `logo` | NVARCHAR(MAX) |  |  | `''` | Logo (URL hoặc base64) (URL hoặc data:image base64) |
| 9 | `nguoiCapNhat` | INT | ✓ | FK |  | Người cập nhật gần nhất → `NguoiDung.Id` |
| 10 | `createdAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm tạo bản ghi |
| 11 | `updatedAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm cập nhật gần nhất |

**Ràng buộc:**
- `CK_CauHinh_singleton`: `(Id=(1))`

## 8. Bảng `DinhMucBOM`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT IDENTITY |  | PK |  | Khoá chính, tự tăng |
| 2 | `thanhPhamId` | INT |  | FK |  | Thành phẩm / bán thành phẩm được định mức → `HangHoa.Id` |
| 3 | `ngayHieuLuc` | DATETIME2 |  |  | `sysdatetime()` | Ngày BOM bắt đầu hiệu lực |
| 4 | `trangThai` | NVARCHAR(20) |  |  | `'DANG_SU_DUNG'` | Trạng thái |
| 5 | `createdAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm tạo bản ghi |
| 6 | `updatedAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm cập nhật gần nhất |

**Ràng buộc:**
- `CK_BOM_trangThai`: `(trangThai='NGUNG_SU_DUNG' OR trangThai='DANG_SU_DUNG')`
- `UX_BOM_MotBanHieuLuc`: UNIQUE (thanhPhamId) khi `(trangThai='DANG_SU_DUNG')`

## 9. Bảng `DinhMucBOM_ChiTiet`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT IDENTITY |  | PK |  | Khoá chính, tự tăng |
| 2 | `bomId` | INT |  | FK |  | BOM chứa dòng này → `DinhMucBOM.Id` (xoá theo) |
| 3 | `vatTuId` | INT |  | FK |  | Vật tư → `HangHoa.Id` |
| 4 | `soLuong` | DECIMAL(18,4) |  |  |  | Số lượng |
| 5 | `haoHut_PhanTram` | DECIMAL(5,2) |  |  | `0` | Tỷ lệ hao hụt (%) |

**Ràng buộc:**
- `CK_BOMCT_haoHut`: `(haoHut_PhanTram>=(0) AND haoHut_PhanTram<=(100))`
- `CK_BOMCT_soLuong`: `(soLuong>(0))`

## 10. Bảng `KeHoachSanXuat`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT IDENTITY |  | PK |  | Khoá chính, tự tăng |
| 2 | `maKeHoach` | NVARCHAR(30) |  | UK |  | Mã kế hoạch |
| 3 | `toSanXuatId` | INT |  | FK |  | Tổ sản xuất phụ trách (S4) → `ToSanXuat.Id` |
| 4 | `ngayLap` | DATETIME2 |  |  | `sysdatetime()` | Ngày lập |
| 5 | `nguoiLap` | INT |  | FK |  | Người lập → `NguoiDung.Id` |
| 6 | `nguoiDuyet` | INT | ✓ | FK |  | Người duyệt → `NguoiDung.Id` |
| 7 | `ngayDuyet` | DATETIME2 | ✓ |  |  | Ngày duyệt |
| 8 | `trangThai` | NVARCHAR(20) |  |  | `'DANG_LAP'` | Trạng thái |
| 9 | `createdAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm tạo bản ghi |
| 10 | `updatedAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm cập nhật gần nhất |

**Ràng buộc:**
- `CK_KHSX_trangThai`: `(trangThai='DA_HUY' OR trangThai='HOAN_THANH' OR trangThai='DA_DUYET' OR trangThai='CHO_DUYET' OR trangThai='DANG_LAP')`
- `UQ_KHSX_ma`: UNIQUE (maKeHoach)

## 11. Bảng `KHSX_ThanhPham`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT IDENTITY |  | PK |  | Khoá chính, tự tăng |
| 2 | `keHoachId` | INT |  | FK |  | Kế hoạch sản xuất → `KeHoachSanXuat.Id` (xoá theo) |
| 3 | `thanhPhamId` | INT |  | FK |  | Thành phẩm / bán thành phẩm được định mức → `HangHoa.Id` |
| 4 | `soLuongSanXuat` | DECIMAL(18,4) |  |  |  | Số lượng cần sản xuất |

**Ràng buộc:**
- `CK_KHSXTP_sl`: `(soLuongSanXuat>=(1))`

## 12. Bảng `KHSX_VatTu`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT IDENTITY |  | PK |  | Khoá chính, tự tăng |
| 2 | `keHoachId` | INT |  | FK |  | Kế hoạch sản xuất → `KeHoachSanXuat.Id` (xoá theo) |
| 3 | `vatTuId` | INT |  | FK |  | Vật tư → `HangHoa.Id` |
| 4 | `tongCanThiet` | DECIMAL(18,4) |  |  |  | Tổng nhu cầu (đã làm tròn theo ĐVT) |
| 5 | `tonKhoHienTai` | DECIMAL(18,4) |  |  |  | Tồn vật lý lúc lập |
| 6 | `daCamKet` | DECIMAL(18,4) |  |  | `0` | Đã cam kết cho KH khác đang mở |
| 7 | `tonKhaDung` | DECIMAL(18,4) |  |  | `0` | Tồn khả dụng = tồn − đã cam kết (có thể âm) |
| 8 | `canMuaThem` | DECIMAL(18,4) |  |  |  |  |

**Ràng buộc:**
- `CK_KHSXVT_canMua`: `(canMuaThem>=(0))`

## 13. Bảng `KHSX_NhuCau`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `keHoachId` | INT |  | PK, FK |  | Kế hoạch sản xuất → `KeHoachSanXuat.Id` (xoá theo) |
| 2 | `cap` | NVARCHAR(10) |  | PK |  | Cấp bóc tách: CAP_1 / NVL_GOC |
| 3 | `vatTuId` | INT |  | PK, FK |  | Vật tư → `HangHoa.Id` |
| 4 | `tongCanThiet` | DECIMAL(18,4) |  |  |  | Tổng nhu cầu (đã làm tròn theo ĐVT) |

**Ràng buộc:**
- `CK_KHSXNC_cap`: `(cap='NVL_GOC' OR cap='CAP_1')`
- `CK_KHSXNC_sl`: `(tongCanThiet>=(0))`

## 14. Bảng `LenhSanXuat`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT IDENTITY |  | PK |  | Khoá chính, tự tăng |
| 2 | `maLenh` | NVARCHAR(30) |  | UK |  | Mã lệnh sản xuất |
| 3 | `keHoachId` | INT | ✓ | FK |  | Kế hoạch sản xuất → `KeHoachSanXuat.Id` |
| 4 | `toSanXuatId` | INT |  | FK |  | Tổ sản xuất phụ trách (S4) → `ToSanXuat.Id` |
| 5 | `ngayPhatLenh` | DATETIME2 |  |  | `sysdatetime()` | Ngày phát lệnh |
| 6 | `ngayYeuCau` | DATETIME2 | ✓ |  |  | Ngày yêu cầu hoàn thành |
| 7 | `nguoiPhatLenh` | INT |  | FK |  | Người phát lệnh → `NguoiDung.Id` |
| 8 | `ghiChu` | NVARCHAR(1000) |  |  | `''` | Ghi chú |
| 9 | `trangThai` | NVARCHAR(20) |  |  | `'CHUA_THUC_HIEN'` | Trạng thái |
| 10 | `createdAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm tạo bản ghi |
| 11 | `updatedAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm cập nhật gần nhất |

**Ràng buộc:**
- `CK_Lenh_trangThai`: `(trangThai='DA_HUY' OR trangThai='HOAN_THANH' OR trangThai='CHO_QC' OR trangThai='DANG_THUC_HIEN' OR trangThai='CHUA_THUC_HIEN')`
- `UQ_Lenh_ma`: UNIQUE (maLenh)

## 15. Bảng `LenhSX_SanPham`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT IDENTITY |  | PK |  | Khoá chính, tự tăng |
| 2 | `lenhId` | INT |  | FK |  | Lệnh sản xuất → `LenhSanXuat.Id` (xoá theo) |
| 3 | `sanPhamId` | INT |  | FK |  | Sản phẩm cần làm → `HangHoa.Id` |
| 4 | `soLuongYeuCau` | DECIMAL(18,4) |  |  |  | Số lượng yêu cầu |
| 5 | `soLuongDaLam` | DECIMAL(18,4) |  |  | `0` | tổ SX tự khai |
| 6 | `soLuongDat` | DECIMAL(18,4) |  |  | `0` | Số lượng đạt (QC kết luận cuối) |
| 7 | `soLuongHuy` | DECIMAL(18,4) |  |  | `0` | Số lượng huỷ (QC kết luận cuối) |
| 8 | `soLuongSuaLai` | DECIMAL(18,4) |  |  | `0` | Số lượng trả về sửa lại (QC kết luận tạm) |

**Ràng buộc:**
- `CK_LenhSP_khongAm`: `(soLuongDaLam>=(0) AND soLuongDat>=(0) AND soLuongHuy>=(0) AND soLuongSuaLai>=(0))`
- `CK_LenhSP_yc`: `(soLuongYeuCau>=(1))`

## 16. Bảng `KiemTraChatLuong`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT IDENTITY |  | PK |  | Khoá chính, tự tăng |
| 2 | `maKiemTra` | NVARCHAR(30) |  | UK |  | Mã phiếu kiểm tra |
| 3 | `loaiKiemDinh` | NVARCHAR(20) |  |  | `'DAU_VAO'` | Loại kiểm định |
| 4 | `hinhThucKiem` | NVARCHAR(10) |  |  | `'TOAN_BO'` | Kiểm toàn bộ / xác suất |
| 5 | `nguoiKiem` | INT |  | FK |  | Người kiểm → `NguoiDung.Id` |
| 6 | `phieuThamChieu` | NVARCHAR(1000) | ✓ |  |  | Tham chiếu tự do (mã chứng từ, link) |
| 7 | `lenhSanXuatId` | INT | ✓ | FK |  | Lệnh SX được nghiệm thu (chỉ ĐẦU RA) → `LenhSanXuat.Id` |
| 8 | `phieuDeNghiId` | INT | ✓ | FK |  | Phiếu đề nghị được kiểm → `PhieuDeNghi.Id` |
| 9 | `nhaCungCapId` | INT | ✓ | FK |  | Nhà cung cấp (khi trả NCC) → `DoiTac.Id` |
| 10 | `ketQua` | NVARCHAR(20) |  |  | `'CHO_KIEM_TRA'` | Kết luận kiểm tra |
| 11 | `daGhiKho` | BIT |  |  | `0` | Đã sinh phiếu kho → khoá phiếu (true → khoá phiếu) |
| 12 | `ghiChu` | NVARCHAR(1000) | ✓ |  |  | Ghi chú |
| 13 | `createdAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm tạo bản ghi |
| 14 | `updatedAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm cập nhật gần nhất |

**Ràng buộc:**
- `CK_QC_hinhThuc`: `(hinhThucKiem='XAC_SUAT' OR hinhThucKiem='TOAN_BO')`
- `CK_QC_ketQua`: `(ketQua='CHO_KIEM_TRA' OR ketQua='DUYET_MOT_PHAN' OR ketQua='KHONG_DAT' OR ketQua='DAT')`
- `CK_QC_lenhChiDauRa`: `(lenhSanXuatId IS NULL OR loaiKiemDinh='DAU_RA')`
- `CK_QC_loai`: `(loaiKiemDinh='HANG_TRA_LAI' OR loaiKiemDinh='XUAT_KHO' OR loaiKiemDinh='DAU_RA' OR loaiKiemDinh='DAU_VAO')`
- `CK_QC_nccChiTraLai`: `(nhaCungCapId IS NULL OR loaiKiemDinh='HANG_TRA_LAI')`
- `CK_QC_pdnTheoLoai`: `(phieuDeNghiId IS NULL OR (loaiKiemDinh='HANG_TRA_LAI' OR loaiKiemDinh='XUAT_KHO'))`
- `CK_QC_traLaiToanBo`: `(loaiKiemDinh<>'HANG_TRA_LAI' OR hinhThucKiem='TOAN_BO')`
- `CK_QC_xuatKhoCanPDN`: `(loaiKiemDinh<>'XUAT_KHO' OR phieuDeNghiId IS NOT NULL)`
- `UQ_QC_ma`: UNIQUE (maKiemTra)

## 17. Bảng `QC_ChiTiet`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT IDENTITY |  | PK |  | Khoá chính, tự tăng |
| 2 | `kiemTraId` | INT |  | FK |  | Phiếu kiểm tra → `KiemTraChatLuong.Id` (xoá theo) |
| 3 | `hangHoaId` | INT |  | FK |  | Hàng hoá → `HangHoa.Id` |
| 4 | `soLuongLo` | DECIMAL(18,4) |  |  | `0` | Cỡ lô (khi kiểm xác suất) (cỡ lô (kiểm xác suất)) |
| 5 | `soLuongKiemTra` | DECIMAL(18,4) |  |  |  | Số lượng kiểm (cỡ mẫu nếu XAC_SUAT) |
| 6 | `soLuongDat` | DECIMAL(18,4) |  |  |  | Số lượng đạt |
| 7 | `soLuongSuaLai` | DECIMAL(18,4) |  |  | `0` | Số lượng trả về sửa lại (kết luận TẠM) |
| 8 | `soLuongHuy` | DECIMAL(18,4) |  |  | `0` | Số lượng huỷ (kết luận cuối) |
| 9 | `soLuongTraNCC` | DECIMAL(18,4) |  |  | `0` | Số lượng trả nhà cung cấp (kết luận cuối (HANG_TRA_LAI)) |
| 10 | `soLuongLoi` | DECIMAL(18,4) |  |  | `0` | Tổng lỗi = sửa lại + huỷ + trả NCC |
| 11 | `loaiLoi` | NVARCHAR(300) | ✓ |  |  | Mô tả loại lỗi |

**Ràng buộc:**
- `CK_QCCT_khongAm`: `(soLuongLo>=(0) AND soLuongKiemTra>=(0) AND soLuongDat>=(0) AND soLuongSuaLai>=(0) AND soLuongHuy>=(0) AND soLuongTraNCC>=(0))`
- `CK_QCCT_soLuongLoi`: `(soLuongLoi=((soLuongSuaLai+soLuongHuy)+soLuongTraNCC))`

## 18. Bảng `QC_PhieuKhoSinhRa`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `kiemTraId` | INT |  | PK, FK |  | Phiếu kiểm tra → `KiemTraChatLuong.Id` (xoá theo) |
| 2 | `phieuNhapXuatId` | INT |  | PK, FK |  | Phiếu kho do QC sinh ra → `PhieuNhapXuat.Id` |

## 19. Bảng `PhieuNhapXuat`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT IDENTITY |  | PK |  | Khoá chính, tự tăng |
| 2 | `maPhieu` | NVARCHAR(30) |  | UK |  | Mã phiếu (tự sinh) |
| 3 | `loaiPhieu` | NVARCHAR(30) |  |  |  | Loại phiếu |
| 4 | `nguoiThucHien` | INT |  | FK |  | Người thực hiện → `NguoiDung.Id` |
| 5 | `ngayThucHien` | DATETIME2 |  |  | `sysdatetime()` | Ngày thực hiện |
| 6 | `phieuThamChieu` | NVARCHAR(1000) | ✓ |  |  | Tham chiếu tự do (mã chứng từ, link) (chuỗi tự do: mã KHSX, link Gmail/Drive...) |
| 7 | `toSanXuatId` | INT | ✓ | FK |  | Tổ sản xuất phụ trách (chỉ phiếu *_SAN_XUAT — S4) → `ToSanXuat.Id` |
| 8 | `doiTac` | NVARCHAR(200) | ✓ |  |  | Tên đối tác (chuỗi tự do) (tên đối tác (chuỗi, chưa phải FK)) |
| 9 | `trangThai` | NVARCHAR(20) |  |  | `'HOAN_THANH'` | Trạng thái |
| 10 | `ghiChu` | NVARCHAR(1000) | ✓ |  |  | Ghi chú |
| 11 | `createdAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm tạo bản ghi |
| 12 | `updatedAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm cập nhật gần nhất |
| 13 | `phieuGocId` | INT | ✓ | FK |  | v7: phiếu bị phiếu đảo này huỷ → `PhieuNhapXuat.Id` |

**Ràng buộc:**
- `CK_PNX_dao`: `((loaiPhieu='NHAP_DAO' OR loaiPhieu='XUAT_DAO') AND phieuGocId IS NOT NULL OR NOT (loaiPhieu='NHAP_DAO' OR loaiPhieu='XUAT_DAO') AND phieuGocId IS NULL)`
- `CK_PNX_khacGoc`: `(phieuGocId IS NULL OR phieuGocId<>Id)`
- `CK_PNX_loai`: `(loaiPhieu='NHAP_DAO' OR loaiPhieu='XUAT_DAO' OR loaiPhieu='XUAT_TRA_NCC' OR loaiPhieu='XUAT_HUY' OR loaiPhieu='GIAI_PHONG_CACH_LY' OR loaiPhieu='NHAP_TRA_LAI' OR loaiPhieu='XUAT_KHAC' OR loaiPhieu='NHAP_KHAC' OR loaiPhieu='XUAT_BAN' OR loaiPhieu='XUAT_SAN_XUAT' OR loaiPhieu='NHAP_SAN_XUAT' OR loaiPhieu='NHAP_MUA')`
- `CK_PNX_trangThai`: `(trangThai='TU_CHOI' OR trangThai='HOAN_THANH' OR trangThai='CHO_DUYET')`
- `UQ_PNX_ma`: UNIQUE (maPhieu)
- `UX_PNX_PhieuGoc`: UNIQUE (phieuGocId) khi `(phieuGocId IS NOT NULL)`

## 20. Bảng `PhieuNhapXuat_ChiTiet`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT IDENTITY |  | PK |  | Khoá chính, tự tăng |
| 2 | `phieuId` | INT |  | FK |  | Phiếu chứa dòng này → `PhieuNhapXuat.Id` (xoá theo) |
| 3 | `hangHoaId` | INT |  | FK |  | Hàng hoá → `HangHoa.Id` |
| 4 | `soLuong` | DECIMAL(18,4) |  |  |  | Số lượng (theo ĐƠN VỊ TỒN (số ghi vào kho)) |
| 5 | `donGia` | DECIMAL(18,4) |  |  | `0` | Đơn giá theo đơn vị tồn (theo đơn vị tồn) |
| 6 | `soLuongMua` | DECIMAL(18,4) | ✓ |  |  | Số lượng theo đơn vị mua |
| 7 | `donViMua` | NVARCHAR(30) | ✓ |  |  | Đơn vị mua |
| 8 | `donGiaMua` | DECIMAL(18,4) | ✓ |  |  | Đơn giá theo đơn vị mua |
| 9 | `quyCachLo` | NVARCHAR(200) | ✓ |  |  | Quy cách lô / NCC |

**Ràng buộc:**
- `CK_PNXCT_donGia`: `(donGia>=(0))`
- `CK_PNXCT_soLuong`: `(soLuong>(0))`

## 21. Bảng `TonKho`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT IDENTITY |  | PK |  | Khoá chính, tự tăng |
| 2 | `hangHoaId` | INT |  | FK, UK |  | Hàng hoá (1 dòng / mặt hàng) → `HangHoa.Id` |
| 3 | `soLuong` | DECIMAL(18,4) |  |  | `0` | Số lượng (tồn THƯỜNG) |
| 4 | `donGiaBinhQuan` | DECIMAL(18,4) |  |  | `0` |  |
| 5 | `giaTriTon` | DECIMAL(18,2) |  |  | `0` | ≈ soLuong × donGiaBinhQuan |
| 6 | `soLuongCachLy` | DECIMAL(18,4) |  |  | `0` | tồn CÁCH LY |
| 7 | `giaTriCachLy` | DECIMAL(18,2) |  |  | `0` |  |
| 8 | `viTri` | NVARCHAR(100) |  |  | `'Kho Tổng'` | Vị trí kho |
| 9 | `createdAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm tạo bản ghi |
| 10 | `updatedAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm cập nhật gần nhất |

**Ràng buộc:**
- `CK_TonKho_khongAm`: `(soLuong>=(0) AND donGiaBinhQuan>=(0) AND giaTriTon>=(0) AND soLuongCachLy>=(0) AND giaTriCachLy>=(0))`
- `UQ_TonKho_HH`: UNIQUE (hangHoaId)

## 22. Bảng `TheKho`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT IDENTITY |  | PK |  | Khoá chính, tự tăng |
| 2 | `hangHoaId` | INT |  | FK |  | Hàng hoá → `HangHoa.Id` |
| 3 | `phieuId` | INT |  | FK |  | Phiếu chứa dòng này → `PhieuNhapXuat.Id` |
| 4 | `loaiGiaoDich` | NVARCHAR(10) |  |  |  | NHAP / XUAT |
| 5 | `loaiTon` | NVARCHAR(10) |  |  | `'THUONG'` | Ô tồn: THUONG / CACH_LY |
| 6 | `soLuongGiaoDich` | DECIMAL(18,4) |  |  |  | Số lượng giao dịch (luôn dương) |
| 7 | `tonTruoc` | DECIMAL(18,4) |  |  |  | tồn CỦA Ô loaiTon trước giao dịch |
| 8 | `tonSau` | DECIMAL(18,4) |  |  |  |  |
| 9 | `donGiaVon` | DECIMAL(18,4) |  |  | `0` |  |
| 10 | `thanhTienVon` | DECIMAL(18,2) |  |  | `0` | = soLuongGiaoDich × donGiaVon |
| 11 | `phieuThamChieu` | NVARCHAR(1000) |  |  | `''` | Tham chiếu tự do (mã chứng từ, link) |
| 12 | `dienGiai` | NVARCHAR(1000) |  |  | `''` | Diễn giải |
| 13 | `nguoiThucHien` | INT |  | FK |  | Người thực hiện → `NguoiDung.Id` |
| 14 | `ngayGiaoDich` | DATETIME2 |  |  | `sysdatetime()` | Ngày giao dịch |
| 15 | `createdAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm tạo bản ghi |
| 16 | `updatedAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm cập nhật gần nhất |

**Ràng buộc:**
- `CK_TheKho_khongAm`: `(soLuongGiaoDich>(0) AND tonSau>=(0))`
- `CK_TheKho_lienHoan`: `(loaiGiaoDich='NHAP' AND tonSau=(tonTruoc+soLuongGiaoDich) OR loaiGiaoDich='XUAT' AND tonSau=(tonTruoc-soLuongGiaoDich))`
- `CK_TheKho_loaiGD`: `(loaiGiaoDich='XUAT' OR loaiGiaoDich='NHAP')`
- `CK_TheKho_loaiTon`: `(loaiTon='CACH_LY' OR loaiTon='THUONG')`

## 23. Bảng `PhieuDeNghi`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT IDENTITY |  | PK |  | Khoá chính, tự tăng |
| 2 | `maPhieu` | NVARCHAR(30) |  | UK |  | Mã phiếu (tự sinh) |
| 3 | `loaiPhieu` | NVARCHAR(20) |  |  |  | Loại phiếu |
| 4 | `phieuXuatGocId` | INT | ✓ | FK |  | → `PhieuDeNghi.Id` |
| 5 | `phieuTraLaiId` | INT | ✓ | FK |  | → `PhieuDeNghi.Id` |
| 6 | `ngay` | DATETIME2 |  |  | `sysdatetime()` | Ngày lập phiếu |
| 7 | `nguoiDeNghi` | NVARCHAR(100) |  |  | `''` | Người đề nghị |
| 8 | `toSanXuatId` | INT | ✓ | FK |  | Tổ sản xuất phụ trách (= bộ phận đề nghị; bắt buộc với XUAT_NVL / TRA_LAI_SX — S4) → `ToSanXuat.Id` |
| 9 | `khoXuatId` | INT |  | FK |  | Kho xuất (với NHAP_NVL / TRA_LAI_SX là kho NHẬN — S4) → `Kho.Id` |
| 10 | `khoNhapId` | INT | ✓ | FK |  | Kho nhập (điều chuyển) (chỉ XUAT_DIEU_CHUYEN, khác kho xuất — S4) → `Kho.Id` |
| 11 | `lyDo` | NVARCHAR(1000) |  |  | `''` | Lý do |
| 12 | `phuongTienVC` | NVARCHAR(150) |  |  | `''` | Phương tiện vận chuyển (XUAT_DIEU_CHUYEN) |
| 13 | `benChiuPhiVC` | NVARCHAR(100) |  |  | `''` | Bên chịu phí vận chuyển (XUAT_DIEU_CHUYEN) |
| 14 | `maSoThue` | NVARCHAR(30) |  |  | `''` | Mã số thuế (XUAT_BAN) |
| 15 | `soDienThoai` | NVARCHAR(30) |  |  | `''` | Số điện thoại (XUAT_BAN) |
| 16 | `trangThai` | NVARCHAR(20) |  |  | `'CHO_DUYET'` | Trạng thái |
| 17 | `nguoiTao` | INT |  | FK |  | Người tạo phiếu → `NguoiDung.Id` |
| 18 | `nguoiDuyet` | INT | ✓ | FK |  | Người duyệt → `NguoiDung.Id` |
| 19 | `ngayDuyet` | DATETIME2 | ✓ |  |  | Ngày duyệt |
| 20 | `ghiChu` | NVARCHAR(1000) |  |  | `''` | Ghi chú |
| 21 | `createdAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm tạo bản ghi |
| 22 | `updatedAt` | DATETIME2 |  |  | `sysdatetime()` | Thời điểm cập nhật gần nhất |

**Ràng buộc:**
- `CK_PDN_khoNhap`: `(loaiPhieu='XUAT_DIEU_CHUYEN' AND khoNhapId IS NOT NULL AND khoNhapId<>khoXuatId OR loaiPhieu<>'XUAT_DIEU_CHUYEN' AND khoNhapId IS NULL)`
- `CK_PDN_loai`: `(loaiPhieu='TRA_LAI_SX' OR loaiPhieu='NHAP_NVL' OR loaiPhieu='XUAT_BAN' OR loaiPhieu='XUAT_DIEU_CHUYEN' OR loaiPhieu='XUAT_NVL')`
- `CK_PDN_toBatBuoc`: `(NOT (loaiPhieu='TRA_LAI_SX' OR loaiPhieu='XUAT_NVL') OR toSanXuatId IS NOT NULL)`
- `CK_PDN_traLai`: `(phieuTraLaiId IS NULL OR loaiPhieu='XUAT_NVL')`
- `CK_PDN_traLaiBatBuoc`: `(loaiPhieu<>'TRA_LAI_SX' OR phieuXuatGocId IS NOT NULL AND len(ltrim(rtrim(lyDo)))>(0))`
- `CK_PDN_trangThai`: `(trangThai='TU_CHOI' OR trangThai='HOAN_THANH' OR trangThai='DA_DUYET' OR trangThai='CHO_DUYET')`
- `CK_PDN_xuatGoc`: `(phieuXuatGocId IS NULL OR loaiPhieu='TRA_LAI_SX')`
- `UQ_PDN_ma`: UNIQUE (maPhieu)

## 24. Bảng `PhieuDeNghi_ChiTiet`

| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |
|---|---|---|:-:|:-:|---|---|
| 1 | `Id` | INT IDENTITY |  | PK |  | Khoá chính, tự tăng |
| 2 | `phieuId` | INT |  | FK |  | Phiếu chứa dòng này → `PhieuDeNghi.Id` (xoá theo) |
| 3 | `hangHoaId` | INT | ✓ | FK |  | Hàng hoá → `HangHoa.Id` |
| 4 | `maHang` | NVARCHAR(50) |  |  | `''` | Mã hàng (lưu lại lúc lập phiếu) (snapshot lúc lập phiếu) |
| 5 | `tenHang` | NVARCHAR(300) |  |  | `''` | Tên hàng (lưu lại lúc lập phiếu) |
| 6 | `dvt` | NVARCHAR(30) |  |  | `''` | Đơn vị tính (lưu lại lúc lập phiếu) |
| 7 | `slCan` | DECIMAL(18,4) |  |  | `0` | Số lượng đề nghị |
| 8 | `thucXuat` | DECIMAL(18,4) |  |  | `0` | Số lượng thực xuất/nhập (0 = dùng slCan) (0 = dùng slCan) |
| 9 | `donGia` | DECIMAL(18,4) |  |  | `0` | Đơn giá theo đơn vị tồn |
| 10 | `ghiChu` | NVARCHAR(500) |  |  | `''` | Ghi chú |

**Ràng buộc:**
- `CK_PDNCT_khongAm`: `(slCan>=(0) AND thucXuat>=(0) AND donGia>=(0))`
