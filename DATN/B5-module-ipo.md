# Bước 5 — Thiết kế module & đặc tả chức năng Input – Processing – Output

> Theo khung *"6 bước triển khai dự án phần mềm"* của GVHD: (1) gom User Stories theo đối tượng dữ liệu thành module,
> (2) mỗi chức năng ghi rõ **Input → Processing → Output**, (3) module độc lập cao, phụ thuộc thấp.
>
> Đặc tả này là **bản thiết kế cho bản đồ án (SQL Server)** — đã gồm các chỗ sửa 🔧 phát hiện ở Bước 3.
> Tên bảng / cột theo `sql/schema.sql`; API giữ nguyên đường dẫn của bản đang chạy để tái dùng giao diện React.

---

## 0. Quy ước chung cho mọi chức năng

| Mục | Quy ước |
|---|---|
| Định dạng | JSON, UTF-8. Ngày giờ ISO 8601. Khoá chính là **số nguyên** (`INT IDENTITY`) thay cho ObjectId của MongoDB |
| Xác thực | Mọi API (trừ đăng nhập) cần header `Authorization: Bearer <JWT>`. Middleware **`protect`**: giải mã JWT → đọc `NguoiDung` từ CSDL **mỗi request** → chặn nếu không tồn tại hoặc `trangThai = 'TamKhoa'` |
| Phân quyền | Middleware **`authorizeRoles(...vaiTro)`** đặt ở **từng route** — dòng "Quyền" của mỗi chức năng dưới đây là danh sách truyền vào |
| Kiểm dữ liệu | `express-validator` kiểm kiểu / khoảng giá trị **trước** controller; quy tắc nghiệp vụ kiểm trong controller; **ràng buộc CHECK / FK của CSDL là lớp chặn cuối** |
| Truy vấn | **Luôn tham số hoá** (Sequelize / `@param`) — không nối chuỗi SQL → chống SQL Injection. Từ khoá tìm kiếm escape ký tự `%`, `_`, `[` trước khi đưa vào `LIKE` |
| Sinh mã chứng từ | Dùng **`SEQUENCE`** của SQL Server, mỗi loại một sequence (`seq_KHSX`, `seq_LS`, `seq_PDNX`…, khai báo ở bảng `DanhMucMa`). Backend **chỉ gọi** `EXEC dbo.sp_SinhMa @loai, @ma OUTPUT` **bên trong transaction lưu chứng từ**, không tự ghép `NEXT VALUE FOR` → không bao giờ trùng, kể cả sau khi xoá 🔧 |
| Giao dịch | Thao tác đụng nhiều bảng chạy trong **một transaction** (`sequelize.transaction()`); lỗi ở bất kỳ bước nào → **rollback toàn bộ** |
| Phân trang | Có `?page=` → trả `{ data, total, page, pages }`; không có → trả mảng |

**Mã phản hồi dùng thống nhất**

| Mã | Khi nào | Thân phản hồi |
|---|---|---|
| 200 OK | Đọc / sửa / thao tác thành công | dữ liệu |
| 201 Created | Tạo mới thành công | bản ghi vừa tạo |
| 400 Bad Request | Dữ liệu sai, vi phạm quy tắc nghiệp vụ, trùng mã | `{ message }` — câu tiếng Việt đọc được cho người dùng |
| 401 Unauthorized | Chưa đăng nhập, token hỏng / hết hạn, tài khoản bị khoá | `{ message }` → giao diện **tự đăng xuất** |
| 403 Forbidden | Đúng người nhưng sai vai trò | `{ message: "Quyền truy cập bị từ chối. Chỉ vai trò … mới được phép." }` |
| 404 Not Found | Không có bản ghi theo `id` | `{ message }` |
| 429 Too Many Requests | Quá giới hạn đăng nhập | `{ message }` |
| 500 Internal Server Error | Lỗi ngoài dự kiến | `{ message }` — **không** kèm chi tiết lỗi khi `NODE_ENV=production`; chi tiết ghi vào log (Winston) |

---

## 1. Kiến trúc module

### 1.1 Gom story thành module

| Module | Đối tượng dữ liệu (bảng) | Story | Số chức năng |
|---|---|---|:-:|
| **MOD-1 Xác thực & Người dùng** | `NguoiDung` | US-CH-01, CH-02, AD-01, AD-02 | 6 |
| **MOD-2 Danh mục** | `HangHoa`, `Kho`, `ToSanXuat`, `DoiTac`, `CauHinhHeThong` | US-AD-04, AD-05, AD-07 *(16/11)* | 6 |
| **MOD-3 BOM & Kế hoạch (MRP)** | `DinhMucBOM(_ChiTiet)`, `KeHoachSanXuat`, `KHSX_ThanhPham`, `KHSX_VatTu`, `KHSX_NhuCau` | US-QD-01, QD-02, QD-03, AD-03, QD-07 *(16/11)* | 6 |
| **MOD-4 Sản xuất & Chất lượng** | `LenhSanXuat`, `LenhSX_SanPham`, `KiemTraChatLuong`, `QC_ChiTiet`, `QC_PhieuKhoSinhRa` | US-QD-04, QD-05, QC-01…05 | 6 |
| **MOD-5 Kho & Phiếu đề nghị** | `TonKho`, `TheKho`, `PhieuNhapXuat(_ChiTiet)`, `PhieuDeNghi(_ChiTiet)` | US-TK-01…05, QD-06, TT-01, TT-02 *(v6)*, AD-06 *(v7)*, TK-06 *(16/11)* | 9 |
| **MOD-6 Báo cáo** | *chỉ đọc* `TonKho`, `TheKho`, `HangHoa` (+ `LenhSanXuat`, `PhieuDeNghi` cho F6.4) | US-CH-03, TT-03 *(v6)* | 4 |
| | | **31 story** | **37** |

### 1.2 Phụ thuộc giữa module (Low Coupling)

```
            MOD-1 Xác thực  ◄──────── mọi module (qua middleware protect / authorizeRoles)
                 │
            MOD-2 Danh mục  ◄──────── MOD-3, MOD-4, MOD-5 (chỉ ĐỌC HangHoa / Kho / ToSanXuat / DoiTac)
                 │
   MOD-3 BOM & KH ──đọc TonKho──►  MOD-5 Kho
        │                              ▲
        ▼ (keHoachId)                  │ GỌI F5.0 ghiBienDongKho()  — điểm ghi kho DUY NHẤT
   MOD-4 Sản xuất & QC ────────────────┘   (chỉ F4.6 QC hàng trả lại)
                                       │
   MOD-6 Báo cáo ──────chỉ ĐỌC─────────┘
```

**Quy tắc giữ phụ thuộc thấp:**
1. **Chỉ MOD-5 được ghi `TonKho` / `TheKho`**, và chỉ qua **một hàm** `F5.0 ghiBienDongKho()`. Module khác muốn động kho phải gọi hàm này
   — *bản đang chạy có hai đường ghi kho riêng (CLAUDE.md mục 8), đây là chỗ hợp nhất lại* 🔧.
2. **Chỉ một hàm** `tinhGiaVon()` chứa công thức bình quân gia quyền → sửa công thức chỉ sửa một chỗ.
3. MOD-3 chỉ **đọc** `TonKho` để tính khả dụng, không bao giờ ghi.
4. Lệnh sản xuất (MOD-4) chỉ đổi trạng thái kế hoạch (MOD-3) qua trạng thái hợp lệ của sơ đồ — không sửa nội dung kế hoạch.
5. MOD-6 **chỉ đọc**; không có API ghi.

### 1.3 Ánh xạ mã nguồn

| Module | Route | Controller | Dịch vụ dùng chung |
|---|---|---|---|
| MOD-1 | `routes/authRoutes.js` | `authController.js` | `middleware/authMiddleware.js` |
| MOD-2 | `hangHoaRoutes`, `khoRoutes`, `toSanXuatRoutes`, `doiTacRoutes`, `cauHinhRoutes` | cùng tên | — |
| MOD-3 | `bomRoutes`, `khsxRoutes` | `bomController`, `khsxController` | `services/mrpService.js` (bóc tách, đã cam kết) — gọi hàm SQL `fn_BocTachBOM`, `fn_DaCamKet` |
| MOD-4 | `lenhSanXuatRoutes`, `qaqcRoutes` | `lenhSanXuatController`, `qaqcController` | `services/dongBoQC.js`, `services/hangTraLai.js` |
| MOD-5 | `phieuNhapXuatRoutes`, `phieuDeNghiRoutes` | `phieuNhapXuatController`, `phieuDeNghiController` | **`services/khoService.js`** (F5.0), `services/giaVon.js` |
| MOD-6 | `tonKhoRoutes`, `dashboardRoutes` | `tonKhoController`, `dashboardController` | — |

---

## MOD-1 · Xác thực & Người dùng

### F1.1 Đăng nhập
`POST /api/auth/login` · Quyền: công khai, giới hạn **100 lần / 15 phút / địa chỉ IP** · Story: US-CH-01

- **Input:** `{ email, matKhau }` — email đúng định dạng; mật khẩu 6–128 ký tự.
- **Processing:**
  1. Kiểm định dạng (validator) → sai thì 400.
  2. `SELECT … FROM NguoiDung WHERE email = @email`.
  3. Không có dòng **hoặc** `bcrypt.compare(matKhau, matKhau_bam)` sai → 401 với **cùng một** thông báo (không lộ email có tồn tại).
  4. `trangThai = 'TamKhoa'` → 401 *"Tài khoản của bạn đã bị khóa"*. *(Kiểm sau bước so mật khẩu → người lạ không dò được email nào bị khoá.)*
  5. Ký JWT chứa `{ id }`, hạn **30 ngày**, khoá `JWT_SECRET` trong `.env`.
- **Output:** `200 { id, maNhanVien, hoTen, email, vaiTro, token }` · `400` · `401` *"Email hoặc mật khẩu không hợp lệ"* / *"Tài khoản của bạn đã bị khóa"* · `429` *"Đăng nhập quá nhiều lần, vui lòng thử lại sau."*

### F1.2 Đổi mật khẩu & cập nhật họ tên
`PUT /api/auth/doi-mat-khau`, `PUT /api/auth/profile` · Quyền: mọi người đã đăng nhập (chỉ sửa **chính mình**, `id` lấy từ token) · Story: US-CH-02

- **Input:** `{ matKhauCu, matKhauMoi }` · hoặc `{ hoTen }` (1–100 ký tự).
- **Processing:**
  1. Thiếu ô nào → 400. `matKhauMoi` < 6 ký tự → 400.
  2. Đọc bản băm hiện tại theo `req.user.id`; `bcrypt.compare(matKhauCu)` sai → 400.
  3. Băm `matKhauMoi` bằng **bcrypt, salt 10** → `UPDATE NguoiDung SET matKhau = @bam, updatedAt = SYSDATETIME()`.
- **Output:** `200 { message: "Đổi mật khẩu thành công" }` · `200 { hoTen }` · `400` *"Mật khẩu cũ không đúng"* / *"Mật khẩu mới phải có ít nhất 6 ký tự"* / *"Vui lòng nhập mật khẩu cũ và mật khẩu mới"*

### F1.3 Tạo tài khoản
`POST /api/auth/register` · Quyền: `ADMIN` · Story: US-AD-01

- **Input:** `{ hoTen, email, matKhau, vaiTro, toSanXuatId? }` — `vaiTro` ∈ `ADMIN | THU_KHO | QUAN_DOC | QA_QC | TO_TRUONG` (v6, Q3).
- **Processing:**
  1. Kiểm định dạng → 400.
  2. Email đã có → 400 *"Email đã tồn tại"* (CSDL còn chặn bằng `UQ_NguoiDung_email`).
  3. **Tổ trưởng** bắt buộc chọn tổ đang dùng → thiếu: 400 *"Tài khoản tổ trưởng phải chọn tổ sản xuất"*; tổ không có / đã ngừng → 400.
     Vai trò khác: bỏ qua `toSanXuatId` gửi lên, lưu `NULL` (CSDL: `CK_NguoiDung_toTruong`).
  4. Băm mật khẩu (bcrypt, salt 10).
  5. `INSERT NguoiDung` → lấy `Id` vừa sinh → `maNhanVien = 'NV' + Id` (3 chữ số) 🔧 *(bản đang chạy lấp "số trống nhỏ nhất" → mã của người đã xoá bị cấp lại cho người mới, rối lịch sử)*.
- **Output:** `201 { id, maNhanVien, hoTen, email, vaiTro, toSanXuatId, toSanXuat: { id, maTo, tenTo } | null }` — **không bao giờ trả `matKhau`** ·
  `400` *"Tài khoản tổ trưởng phải chọn tổ sản xuất"* · `403` *"Chỉ Admin mới có quyền thực hiện hành động này"*.
  Đăng nhập (F1.1) cũng trả kèm `toSanXuat` — giao diện tổ trưởng dùng để khoá ô *Bộ phận* và đặt tiêu đề trang Tiến độ tổ.

### F1.4 Danh sách & sửa tài khoản
`GET /api/auth/users`, `PUT /api/auth/users/:id` 🔧 · Quyền: `ADMIN` · Story: US-AD-01

- *API sửa là **API mới**: bản đang chạy chỉ có tạo / khoá / xoá tài khoản → Quản trị không đổi được vai trò, không đặt lại được mật khẩu
  (phát hiện nhờ rà soát tự động R9, `srs/build-srs.mjs`).*
- **Input:** sửa: `{ hoTen?, email?, vaiTro?, toSanXuatId?, matKhau? }` (mật khẩu chỉ khi Quản trị đặt lại).
- **Processing:** danh sách `SELECT` **bỏ cột `matKhau`**, sắp theo `maNhanVien`. Sửa: email mới trùng người khác → 400; có `matKhau` → băm lại.
  Quản trị **không tự hạ vai trò của chính mình** (tránh mất quản trị viên cuối cùng) 🔧.
  Tổ của tổ trưởng (v6): đổi **sang** Tổ trưởng phải kèm tổ → thiếu 400; vẫn là tổ trưởng mà không gửi tổ → giữ tổ cũ (tổ cũ đã ngừng vẫn giữ được);
  đổi **khỏi** Tổ trưởng → tự bỏ gắn tổ. Danh sách trả kèm `toSanXuat`.
- **Output:** `200 [ … ]` / `200 { … }` · `400` *"Email đã tồn tại"* / *"Bạn không thể tự hạ vai trò của chính mình"* / *"Tài khoản tổ trưởng phải chọn tổ sản xuất"* ·
  `404` *"Không tìm thấy người dùng"*

### F1.5 Khoá / mở khoá tài khoản
`PUT /api/auth/users/:id/status`, `DELETE /api/auth/users/:id` · Quyền: `ADMIN` · Story: US-AD-02

- **Input:** `:id` (số nguyên).
- **Processing:**
  1. Không có tài khoản → 404.
  2. `:id` trùng người đang đăng nhập → 400.
  3. Đảo `trangThai`: `HoatDong` ⇄ `TamKhoa`.
  4. **Không xoá** tài khoản: phiếu, thẻ kho đã ghi vẫn trỏ khoá ngoại tới người này. Xoá vĩnh viễn chỉ cho phép khi tài khoản **chưa có chứng từ nào**; còn lại CSDL chặn bằng FK → báo *"Tài khoản đã có chứng từ — hãy khoá thay vì xoá"* 🔧.
  5. Vì `protect` đọc lại `NguoiDung` mỗi request, token cũ của người bị khoá **mất hiệu lực ngay** ở request kế tiếp.
- **Output:** `200 { message: "Đã Khóa tài khoản thành công" | "Đã Mở khóa tài khoản thành công", trangThai }` · `400` *"Bạn không thể tự khóa tài khoản của chính mình"* · `404`
  · Xoá: `200 { message: "Đã xóa tài khoản vĩnh viễn" }` · `400` *"Không thể tự xóa tài khoản của chính mình"* / *"Tài khoản đã có chứng từ — hãy khoá thay vì xoá"*

### F1.6 Middleware bảo vệ & phân quyền *(dùng chung, không phải API)*
`protect`, `authorizeRoles(...vaiTro)`, `admin`, `vanPhong` · Story: US-CH-01 AC5, US-TT-02 AC4, mọi AC 403

- **Input:** header `Authorization`.
- **Processing:** không có header → 401 *"…không có token"*; `jwt.verify` lỗi / hết hạn → 401 *"…token hỏng"*; đọc người dùng theo `id`, không có hoặc `TamKhoa` → 401;
  gắn `req.user`. `authorizeRoles`: `req.user.vaiTro` không thuộc danh sách → 403 *"Quyền truy cập bị từ chối. Chỉ vai trò … mới được phép."*;
  `admin` (dùng cho các route chỉ Quản trị như F1.3) → 403 *"Chỉ Admin mới có quyền thực hiện hành động này"*.
  `vanPhong` (v6) = `authorizeRoles` 4 vai trò `ADMIN, THU_KHO, QUAN_DOC, QA_QC` — gắn vào các API "mọi vai trò xem" trước đây chỉ có `protect`
  (tồn kho, dashboard, BOM, đối tác, danh sách lệnh): thêm vai trò mới mà quên điểm này thì vai trò đó tự được xem hết.
  Phạm vi **tổ mình** của tổ trưởng **không** kiểm được ở middleware (cùng vai trò, khác tổ) → kiểm theo dòng dữ liệu trong controller (F5.2, F5.6, F6.4).
- **Output:** cho đi tiếp (`next()`) · `401` · `403`. Phía giao diện: bộ chặn `fetch` toàn cục gặp 401 (trừ chính API đăng nhập) → xoá phiên → về trang đăng nhập (sơ đồ UF1b).

---

## MOD-2 · Danh mục

### F2.1 Quản lý hàng hoá
`GET/POST /api/hanghoa`, `PUT/DELETE /api/hanghoa/:id` · Quyền: xem — mọi vai trò (tổ trưởng: **không kèm giá vốn**, v6); thêm / sửa / xoá — `ADMIN` · Story: US-AD-04

- **Input:** `{ maHangHoa, tenHangHoa, loaiHangHoa, donViTinh, quyCach?, toSanXuatId?, tonToiThieu?, giaVon?, donViMua?, kieuQuyDoi?, heSoQuyDoi? }`
  — `loaiHangHoa` ∈ `VAT_TU | BAN_THANH_PHAM | THANH_PHAM`; `kieuQuyDoi` ∈ `KHONG | CO_DINH | BIEN_THIEN`; số ≥ 0.
  Danh sách: `?page=&keyword=&loaiHangHoa=&toSanXuatId=`.
- **Processing:**
  - Tạo: mã trùng → 400 (CSDL: `UQ_HangHoa_ma`).
  - Tổ phụ trách (tuỳ chọn, S4 — khoá ngoại `FK_HangHoa_To`): không có trong danh mục → 400; tổ **ngừng sử dụng** không gắn mới được,
    nhưng mặt hàng đang gắn sẵn vẫn sửa được phần khác; gửi `null` để bỏ gắn.
  - Tìm kiếm: `WHERE maHangHoa LIKE @kw OR tenHangHoa LIKE @kw` (từ khoá đã escape), phân trang `OFFSET … FETCH NEXT …`.
  - Xoá: đang nằm trong `DinhMucBOM` / `DinhMucBOM_ChiTiet` → 400; `TonKho.soLuong + soLuongCachLy > 0` → 400;
    đã có `TheKho` / phiếu → CSDL chặn bằng FK → 400 *"Mặt hàng đã có chứng từ, không xoá được"* 🔧.
  - Sửa: **không đổi được `maHangHoa`** (đã in trên chứng từ). Quy đổi: `KHONG` → xoá `donViMua`, `heSoQuyDoi`; `CO_DINH` cần `donViMua` + hệ số > 0; `BIEN_THIEN` cần `donViMua`.
- **Output:** `200 { data, total, page, pages }` (mỗi mặt hàng kèm `toSanXuat: { id, maTo, tenTo }`) · `201` · `200` · `200 { message: "Đã xoá hàng hoá" }` ·
  `400` *"Không tìm thấy tổ sản xuất"* / *"Tổ "…" đã ngừng sử dụng"* / *"Mã hàng hoá đã tồn tại"* / *"Không thể xóa: hàng hoá đang được dùng trong BOM"* / *"Không thể xóa: hàng hoá đang có tồn kho. Hãy xuất hết tồn kho trước."* / *"Mặt hàng đã có chứng từ, không xoá được"* / *"Không đổi được mã hàng hoá — …"* / *"Quy đổi cố định phải có hệ số lớn hơn 0 …"* · `404` *"Không tìm thấy hàng hoá"*

### F2.2 Import giá vốn định mức từ CSV
`POST /api/hanghoa/import-gia` · Quyền: `ADMIN` · Story: US-AD-04 AC2, AC5

- **Input:** `{ items: [{ maHangHoa, giaVon }] }` — giao diện đọc file CSV bằng **parser đúng chuẩn RFC 4180** (hiểu ngoặc kép, dấu phẩy trong ô) 🔧, gửi kèm số dòng gốc.
- **Processing:**
  1. `items` rỗng / không phải mảng → 400.
  2. Từng dòng: `maHangHoa` trống, hoặc `giaVon` không phải số, hoặc < 0, hoặc dạng `15.000` (dấu chấm phân cách nghìn — máy hiểu thành 15),
     hoặc mã lặp lại trong file → đưa vào `dongLoi` kèm số dòng và lý do 🔧 *(bản đang chạy bỏ qua âm thầm)*. Giao diện gửi **mọi** dòng (kể cả dòng lỗi) để báo cáo do máy chủ lập.
  3. Dòng hợp lệ: `UPDATE HangHoa SET giaVon = @gia WHERE maHangHoa = @ma`; 0 dòng bị ảnh hưởng → đưa vào `notFound`.
  4. Toàn bộ trong **một transaction** — file lỗi giữa chừng không để lại nửa vời.
- **Output:** `200 { message: "Đã cập nhật N mã hàng.", updated, notFound: [ma…], dongLoi: [{ dong, ma, lyDo }] }` · `400`

### F2.3 Danh mục kho, tổ sản xuất, đối tác
`GET/POST /api/kho`, `PUT/DELETE /api/kho/:id`, `GET/POST /api/tosanxuat`, `PUT/DELETE /api/tosanxuat/:id`, `GET/POST /api/doitac`, `PUT/DELETE /api/doitac/:id` · Quyền: xem kho, tổ — mọi vai trò (form phiếu cần); xem đối tác — 4 vai trò văn phòng (v6); kho, tổ — `ADMIN`; đối tác thêm / sửa — `ADMIN, THU_KHO`, xoá — `ADMIN` · Story: US-AD-05

- **Input:** kho `{ maKho, tenKho, diaChi?, moTa?, trangThai? }` · tổ `{ maTo, tenTo, moTa?, trangThai? }` · đối tác `{ maDoiTac, tenDoiTac, loaiDoiTac, soDienThoai?, diaChi?, email?, ghiChu?, trangThai? }`, `loaiDoiTac` ∈ `NCC | DAI_LY | KHACH_LE`.
- **Processing:** mã kho, mã tổ tự viết HOA; mã trùng → 400. Danh sách trả cả dòng ngừng dùng; ô chọn trên phiếu chỉ lấy dòng `trangThai = 1`.
  **Xoá:** nếu đã được tham chiếu → từ chối, gợi ý đặt `trangThai = 0` (*ngừng sử dụng*), **nêu rõ dùng ở đâu, bao nhiêu** 🔧. Kho, tổ là
  **khoá ngoại** (S4, v5) nên đếm theo id: kho — `PhieuDeNghi.khoXuatId / khoNhapId` (+ `TonKho.viTri` là ô ghi chú vị trí, đếm theo tên);
  tổ — `toSanXuatId` của `KeHoachSanXuat`, `LenhSanXuat`, `HangHoa`, `PhieuNhapXuat`, `PhieuDeNghi`; đối tác — `PhieuNhapXuat.doiTac` (tên) +
  `KiemTraChatLuong.nhaCungCapId` (khoá ngoại). Lọt qua bước đếm thì FK vẫn chặn → cùng câu báo.
  **Đổi tên** vẫn cho phép: chứng từ trỏ khoá ngoại nên **hiện tên mới ngay** (riêng `PhieuNhapXuat.doiTac` là chuỗi chụp lúc ghi).
  **Ngừng sử dụng:** không chọn được cho chứng từ MỚI; chứng từ cũ đang trỏ tới vẫn sửa được phần khác.
- **Output:** `200 / 201` · `400` *"Mã kho đã tồn tại"* / *"Mã tổ đã tồn tại"* / *"Mã đối tác đã tồn tại"* / *"… đang được sử dụng, hãy chuyển sang Ngừng sử dụng"* · `404`

### F2.4 Cấu hình thông tin công ty
`GET /api/cauhinh` (mọi vai trò) · `PUT /api/cauhinh` (`ADMIN`) · Story: US-AD-05 AC2

- **Input:** `{ tenCongTy, maSoThue, diaChi, soDienThoai, email, website, logo }` — `logo` là URL hoặc ảnh base64 (thân request tối đa 1 MB).
- **Processing:** bảng **chỉ có 1 dòng** (`CK_CauHinh_singleton`: `Id = 1`). GET: chưa có dòng → `INSERT` giá trị mặc định rồi trả về. PUT: `UPDATE … WHERE Id = 1`, ghi `nguoiCapNhat`.
  `logo` chỉ nhận chuỗi rỗng, URL `http(s)://` hoặc `data:image/…;base64,` — chặn chuỗi lạ (vd `javascript:`) lọt vào thẻ `<img>` của phiếu in.
- **Output:** `200 { …cấu hình }` · `400` (quá 1 MB / sai định dạng) *"Logo phải là đường dẫn http(s) hoặc ảnh base64 (data:image/…)"*

### F2.5 Thông tin hệ thống
`GET /api/cauhinh/system-info` · Quyền: `ADMIN` · Story: US-AD-05

- **Input:** —
- **Processing:** đọc phiên bản ứng dụng (`package.json`), phiên bản SQL Server, số bản ghi các bảng chính. **Không** trả tên đăng nhập / mật khẩu CSDL, `JWT_SECRET`.
- **Output:** `200 { phienBan, nodeVersion, moiTruong, uptimeGiay, thoiGianServer, csdl: { ketNoi, ten, mayChu, phienBanSQLServer, banSQLServer }, soLieu: { nguoiDung, hangHoa, kho, toSanXuat, doiTac, phieuNhapXuat, phieuDeNghi } }`

---

### F2.6 Nạp danh mục hàng hoá từ Excel *(16/11)*
`POST /api/hanghoa/import` 🔧 · Quyền: `ADMIN` (M0 P04) · Story: US-AD-07

- **Input:** `{ items: [{ dong, maHangHoa, tenHangHoa, loaiHangHoa, donViTinh, quyCach?, toSanXuat?, tonToiThieu?, giaVon? }] }` — giao diện đọc file
  `.xlsx` ngay trên trình duyệt (`read-excel-file`), ghép cột theo **dòng tiêu đề** của file mẫu, gửi kèm số dòng gốc. Tối đa 5.000 dòng.
- **Processing:**
  1. `items` rỗng / không phải mảng → 400.
  2. Kiểm **mọi** dòng trước khi ghi: thiếu mã; mã lặp lại trong file (không phân biệt hoa thường — CSDL `Vietnamese_CI_AS`); mã mới thiếu tên / ĐVT / loại;
     loại không thuộc *Vật tư / Bán thành phẩm / Thành phẩm* (nhận cả mã `VAT_TU`… và viết tắt NVL, BTP, TP); quá độ dài cột; số (tồn tối thiểu, giá vốn)
     không hợp lệ, âm, hoặc dạng `15.000`; tổ (tra theo **mã hoặc tên**) không có / đã ngừng dùng; mã đang có BOM mà đổi thành *Vật tư*.
  3. **Có dòng lỗi → 400, không ghi dòng nào** (khác F2.2 ghi phần hợp lệ: ở đây thêm mã mới, ghi dở thì khó dò lại).
  4. Không lỗi → một transaction: mã chưa có → `INSERT`; mã đã có → `UPDATE` **chỉ các ô có giá trị** (ô trống giữ giá trị cũ). Mã hàng không đổi.
- **Output:** `200 { message: "Đã thêm N mã mới, cập nhật M mã.", created, updated }` ·
  `400 { message: "File có N dòng lỗi — chưa ghi dòng nào. Hãy sửa file rồi nạp lại.", dongLoi: [{ dong, ma, lyDo }] }` / *"File không có dòng dữ liệu nào"* · `403`

## MOD-3 · BOM & Kế hoạch sản xuất (MRP)

### F3.1 Lưu định mức BOM
`GET /api/bom(/:id)`, `POST /api/bom`, `DELETE /api/bom/:id` · Quyền: xem — 4 vai trò văn phòng (v6); lưu — `ADMIN, QUAN_DOC`; xoá — `ADMIN` · Story: US-QD-01

- **Input:** `{ thanhPhamId, danhSachVatTu: [{ vatTuId, soLuong, haoHut_PhanTram }] }` — ≥ 1 dòng; `soLuong` > 0; hao hụt 0–100.
- **Processing:**
  1. `thanhPhamId` không tồn tại, hoặc `loaiHangHoa = 'VAT_TU'` → 400. Vật tư không tồn tại → 400.
  2. Một vật tư xuất hiện 2 lần trong danh sách 🔧: **cùng % hao hụt → cộng dồn** thành một dòng (giữ được BOM cố ý tách dòng);
     **khác % hao hụt → 400** — không đoán được ý người nhập, yêu cầu tự gộp.
  3. **Kiểm vòng lặp** 🔧 (trong transaction lưu): hàm `fn_VongLapBOM(@thanhPhamId, @vatTuId)` — CTE đệ quy đi **xuôi** từ từng `vatTuId`
     qua các BOM đang hiệu lực; gặp lại `thanhPhamId` (hoặc `vatTuId = thanhPhamId`) → 400 kèm **đường đi ngắn nhất theo mã hàng,
     bắt đầu từ sản phẩm đang lưu**.
  4. Transaction: sản phẩm đã có BOM → xoá các dòng `DinhMucBOM_ChiTiet` cũ, chèn mới, đặt lại `DANG_SU_DUNG` + `ngayHieuLuc`;
     chưa có → `INSERT DinhMucBOM` + chi tiết.
     Chỉ mục duy nhất có điều kiện `UX_BOM_MotBanHieuLuc` bảo đảm **mỗi sản phẩm chỉ một BOM đang dùng**.
  5. Xoá: `DELETE DinhMucBOM` — dòng chi tiết xoá theo `ON DELETE CASCADE`. Kế hoạch đã lập **không bị ảnh hưởng** vì nhu cầu
     của nó đã lưu sẵn trong `KHSX_NhuCau` (ảnh chụp lúc lập).
- **Output:** `201 { id, thanhPhamId, thanhPham: { id, maHangHoa, tenHangHoa, donViTinh, loaiHangHoa }, trangThai, ngayHieuLuc,
  danhSachVatTu: [{ vatTuId, vatTu: {…}, soLuong, haoHut_PhanTram }] }` (tạo mới) · `200` (thay thế — cùng `id`) ·
  `400` *"Sản phẩm không hợp lệ (phải là Thành phẩm hoặc Bán thành phẩm)"* / *"Định mức tạo vòng lặp: B → A → B"* /
  *"Vật tư [mã] tên có 2 dòng với hao hụt khác nhau (x% và y%) — hãy gộp thành một dòng"* / lỗi dữ liệu ·
  `404` *"Không tìm thấy Định mức BOM"* · xoá: `200 { message: "Đã xoá Định mức BOM" }`

### F3.2 Bóc tách nhu cầu vật tư
`POST /api/khsx/boc-tach` · Quyền: `ADMIN, QUAN_DOC` · Story: US-QD-02

- **Input:** `{ danhSachThanhPham: [{ thanhPhamId, soLuong }], chiCapMot: true|false, boQuaKeHoachId? }` — ≥ 1 dòng, `soLuong` nguyên ≥ 1,
  mỗi `thanhPhamId` phải là Thành phẩm / Bán thành phẩm; `chiCapMot` mặc định `true`. Màn hình **sửa** kế hoạch gửi `boQuaKeHoachId` = chính nó.
- **Processing** (hàm SQL trong `sql/bom_mrp.sql`, Node chỉ gọi và trả kết quả). Danh sách thành phẩm gửi xuống SQL dưới dạng **một
  tham số JSON**, tách bằng `OPENJSON` vào biến kiểu bảng `dbo.DanhSachSanXuat` (Sequelize không truyền thẳng được kiểu bảng):
  1. **Bóc tách** `fn_BocTachBOM(@ds, @chiCapMot)` — CTE đệ quy: mỗi cấp nhân `soLuong × (1 + haoHut/100)`; `chiCapMot = 1` dừng ở cấp 1;
     chống vòng lặp bằng cột đường đi đã ghé — nhánh lặp bị cắt, các nhánh khác vẫn tính; Node tìm lại các cạnh lặp để trả
     `canhBao` + ghi log cảnh báo (US-QD-02 AC6).
  2. **Cộng dồn** vật tư dùng chung ở nhiều nhánh (`GROUP BY vatTuId`), rồi **làm tròn MỘT lần** `fn_LamTronTheoDVT`:
     ĐVT đếm (Cái, Bộ…) làm tròn **lên**; ĐVT đo (Met, Kg, Lít…) giữ 4 số lẻ. *Không làm tròn trong đệ quy.*
  3. **Đã cam kết** `fn_DaCamKet(@boQuaKeHoachId, @chiCapMot)` = Σ `KHSX_NhuCau.tongCanThiet` của các kế hoạch `CHO_DUYET` + `DA_DUYET`,
     **chỉ cộng cùng cấp** (`CAP_1` hoặc `NVL_GOC`), bỏ qua chính kế hoạch đang sửa.
  4. Với mỗi vật tư: `tonVatLy = TonKho.soLuong` (chỉ tồn **thường**, không tính cách ly);
     `tonKhaDung = tonVatLy − daCamKet` (có thể âm); `canMuaThem = max(0, tongCanThiet − tonKhaDung)`.
  5. Sắp `canMuaThem` giảm dần, cùng mức thì theo mã hàng.
- **Output:** `200 { bangVatTuCanThiet: [{ vatTuId, vatTu: { id, maHangHoa, tenHangHoa, donViTinh, loaiHangHoa }, tongCanThiet,
  tonKhoHienTai, daCamKet, tonKhaDung, canMuaThem }], canhBao: [string] }` — `tonKhoHienTai` là `tonVatLy` ở bước 4, giữ tên trường
  giao diện đang dùng · `400` *"Vui lòng chọn ít nhất một thành phẩm để sản xuất"* / *"[mã] tên là vật tư — kế hoạch chỉ lập cho
  Thành phẩm / Bán thành phẩm"* / lỗi dữ liệu
- **Ví dụ kiểm thử (US-QD-02 AC1):** cần 70 · tồn 100 · đã cam kết 60 → khả dụng 40 · cần mua **30**.

### F3.3 Xem / lưu / sửa kế hoạch sản xuất
`GET /api/khsx`, `POST /api/khsx`, `PUT /api/khsx/:id` · Quyền: xem — `ADMIN, QUAN_DOC, QA_QC, THU_KHO`; lưu / sửa — `ADMIN, QUAN_DOC` · Story: US-QD-03

- **Input:** `{ toSanXuatId, danhSachThanhPham: [{ thanhPhamId, soLuong }], chiCapMot, trangThai }` — `trangThai` ∈ **`DANG_LAP | CHO_DUYET`** 🔧
  (mặc định `DANG_LAP`), `chiCapMot` mặc định `true`. Sửa: mọi trường tuỳ chọn — không gửi `danhSachThanhPham` thì giữ danh sách cũ.
  `toSanXuatId` là **khoá ngoại** tới `ToSanXuat` (S4, `FK_KHSX_To`). Xem: `?trangThai=DA_DUYET,CHO_DUYET` · `?page=&limit=`.
- **Processing:**
  1. Thiếu `toSanXuatId` → 400; tổ không có / đã ngừng sử dụng → 400 (sửa kế hoạch đang gắn tổ đã ngừng thì giữ được).
     `trangThai` khác 2 giá trị trên → **403** *(duyệt chỉ qua F3.4)* 🔧.
  2. Sửa: kế hoạch không ở `DANG_LAP` / `CHO_DUYET` → 400.
  3. **Không tin bảng do trình duyệt gửi lên:** máy chủ tự chạy lại F3.2 ở **cả hai cấp**.
  4. Transaction:
     - `INSERT KeHoachSanXuat` với `maKeHoach` lấy từ `sp_SinhMa 'KHSX'`, `nguoiLap = req.user.id` (sửa: `UPDATE`).
     - Xoá rồi chèn lại `KHSX_ThanhPham`, `KHSX_VatTu` (bảng **hiển thị** theo chế độ người lập chọn), `KHSX_NhuCau` (**2 cấp** — nguồn duy nhất để tính đã cam kết).
- **Output:** `201 { id, maKeHoach, toSanXuatId, toSanXuat: { id, maTo, tenTo }, ngayLap, trangThai, nguoiLap: { id, hoTen }, nguoiDuyet, ngayDuyet,
  danhSachThanhPham: [{ thanhPhamId, thanhPham: {…}, soLuongSanXuat }], bangVatTuCanThiet: [ …như F3.2 ] }` · `200` ·
  xem: mảng, hoặc `{ data, total, page, pages }` khi có `?page` ·
  `400` *"Vui lòng chọn tổ sản xuất"* / *"Không tìm thấy tổ sản xuất"* / *"Tổ "…" đã ngừng sử dụng"* / *"Không thể sửa kế hoạch đã duyệt hoặc hoàn thành"* ·
  `403` *"Chỉ Quản trị mới được duyệt kế hoạch — khi lưu chỉ chọn Đang lập hoặc Chờ duyệt"* · `404` *"Không tìm thấy kế hoạch sản xuất"*

### F3.4 Duyệt / huỷ kế hoạch — máy trạng thái
`PATCH /api/khsx/:id/status` · Quyền: `ADMIN` · Story: US-AD-03

- **Input:** `{ trangThai }`.
- **Processing:** chỉ cho phép các bước chuyển 🔧:

  | Từ | Sang được |
  |---|---|
  | `DANG_LAP` | `CHO_DUYET`, `DA_HUY` |
  | `CHO_DUYET` | `DA_DUYET`, `DANG_LAP` (trả về sửa), `DA_HUY` |
  | `DA_DUYET` | `HOAN_THANH` (**hệ thống tự chuyển** khi lệnh sản xuất của kế hoạch `HOAN_THANH` — quyết định tạm **Q1**, Phần 0), `DA_HUY` |
  | `HOAN_THANH`, `DA_HUY` | — (trạng thái cuối) |

  Sang `DA_DUYET` → ghi `nguoiDuyet`, `ngayDuyet`. Sang `CHO_DUYET` / `DA_DUYET` → bảo đảm có `KHSX_NhuCau` 2 cấp.
  Sang `DA_HUY` → kế hoạch tự rời khỏi `fn_DaCamKet` (vật tư thôi bị giữ chỗ — không cần xoá dòng nào).
  Gọi API đặt `HOAN_THANH` bằng tay → 400 (chỉ hệ thống đặt, MOD-4).
  Sang `DA_HUY` khi kế hoạch còn lệnh sản xuất chưa đóng (`CHUA_THUC_HIEN` / `DANG_THUC_HIEN` / `CHO_QC`) → 400: huỷ thì vật tư thôi giữ chỗ trong
  khi xưởng vẫn đang làm — phải huỷ lệnh trước.
- **Output:** `200 { …keHoach }` · `400` *"Không chuyển được từ trạng thái X sang Y"* (X, Y là tên tiếng Việt: *Đang lập, Chờ duyệt,
  Đã duyệt, Hoàn thành, Đã huỷ*) / *"Kế hoạch tự chuyển Hoàn thành khi lệnh sản xuất của nó hoàn thành — không đặt bằng tay"* /
  *"Kế hoạch đang có lệnh sản xuất LS-… — huỷ lệnh trước rồi mới huỷ kế hoạch"* · `403` · `404`

### F3.5 Xoá kế hoạch
`DELETE /api/khsx/:id` · Quyền: `ADMIN, QUAN_DOC` · Story: US-QD-03 AC4

- **Input:** `:id`.
- **Processing:** trạng thái `DA_DUYET` / `HOAN_THANH` → 400. Đã có lệnh sản xuất trỏ tới (`LenhSanXuat.keHoachId`) → CSDL chặn FK → 400.
  Còn lại: `DELETE KeHoachSanXuat` — các bảng con xoá theo `ON DELETE CASCADE`. Mã đã cấp **không tái sử dụng** (sequence).
- **Output:** `200 { message: "Đã xóa kế hoạch sản xuất thành công" }` · `400` *"Không thể xóa kế hoạch đã duyệt hoặc hoàn thành"* /
  *"Kế hoạch đã có lệnh sản xuất — không xoá được"* · `404`

---

### F3.6 Nạp định mức BOM từ Excel *(16/11)*
`POST /api/bom/import` 🔧 · Quyền: `ADMIN`, `QUAN_DOC` (M0 P10) · Story: US-QD-07

- **Input:** `{ items: [{ dong, maThanhPham, maVatTu, soLuong, haoHut? }] }` — **mỗi dòng một vật tư**; các dòng cùng `maThanhPham` là một định mức. Tối đa 10.000 dòng.
- **Processing:**
  1. Kiểm mọi dòng: thiếu mã; mã sản phẩm / vật tư không có trong danh mục; sản phẩm là *Vật tư*; sản phẩm tự chứa chính nó; số lượng ≤ 0 hoặc
     không phải số; hao hụt ngoài 0–100. Có lỗi → 400, không ghi gì.
  2. Một transaction cho cả file. Với từng sản phẩm: gộp dòng trùng vật tư như F3.1 (cùng hao hụt → cộng dồn, khác → lỗi), rồi gọi **đúng hàm ghi của F3.1**
     (kiểm vòng lặp bằng `fn_VongLapBOM`, thay toàn bộ dòng nếu sản phẩm đã có định mức). Vì chung transaction, vòng lặp **giữa các định mức trong cùng file** cũng bị bắt.
  3. Một định mức lỗi → huỷ cả transaction, báo dòng đầu của định mức đó. Sản phẩm không có trong file giữ nguyên định mức.
- **Output:** `200 { message: "Đã thêm N định mức mới, thay thế M định mức.", created, updated }` ·
  `400 { message: "File có N dòng lỗi — chưa ghi định mức nào. Hãy sửa file rồi nạp lại.", dongLoi }` (lý do có thể là *"Định mức tạo vòng lặp: …"*) · `403`

## MOD-4 · Sản xuất & Kiểm tra chất lượng

### F4.1 Phát lệnh / sửa lệnh sản xuất
`GET /api/lenhsx(/:id)`, `POST /api/lenhsx`, `PUT /api/lenhsx/:id` 🔧 *(sửa — 04/11)* · Quyền: xem danh sách — 4 vai trò văn phòng (v6 — tổ trưởng xem lệnh của tổ qua F6.4); xem chi tiết — `ADMIN, QUAN_DOC, THU_KHO`; phát / sửa lệnh — `ADMIN, QUAN_DOC` · Story: US-QD-04

- **Input:** `{ keHoachId?, toSanXuatId?, ngayYeuCau?, ghiChu?, danhSachSanPham?: [{ sanPhamId, soLuongYeuCau }] }` — `soLuongYeuCau` nguyên ≥ 1.
  Có `keHoachId` → sản phẩm + số lượng **lấy theo kế hoạch** (`KHSX_ThanhPham`), danh sách trình duyệt gửi bị bỏ qua 🔧; thiếu tổ thì lấy tổ của kế hoạch
  (S4 — khoá ngoại `FK_Lenh_To`; tổ của kế hoạch đã duyệt vẫn phát lệnh được dù sau đó tổ bị ngừng sử dụng, đơn gấp chọn tổ ngừng → 400).
  Xem: `GET ?trangThai=A,B` · `?toSanXuatId=` · `?keHoachId=`.
- **Processing:**
  1. Đơn gấp (không kế hoạch): danh sách rỗng → 400; sản phẩm phải là Thành phẩm / Bán thành phẩm; một sản phẩm nhập 2 dòng → cộng dồn
     (tiến độ ghi theo từng sản phẩm). Không có tổ → 400.
  2. Có `keHoachId` (transaction, khoá dòng kế hoạch `UPDLOCK, HOLDLOCK` — hai người phát lệnh cùng lúc thì người sau thấy lệnh của người trước):
     kế hoạch phải `DA_DUYET`, nếu không → 400 🔧. Kế hoạch đã có lệnh chưa huỷ → 400 (mỗi kế hoạch một lệnh còn hiệu lực).
  3. `INSERT LenhSanXuat` (`maLenh` lấy từ `sp_SinhMa 'LS'`, `trangThai = 'CHUA_THUC_HIEN'`, `nguoiPhatLenh`) + `LenhSX_SanPham`.
     Kế hoạch **giữ nguyên `DA_DUYET`** → vật tư vẫn được giữ chỗ cho tới khi lệnh hoàn thành (quyết định tạm **Q1**, Phần 0) 🔧.
  4. **Sửa** (`PUT`, US-QD-04 AC5–AC7): transaction, khoá dòng lệnh (cùng khoá với F4.2 — Quản đốc khác đang ghi tiến độ thì lần sửa chờ rồi thấy
     lệnh đã bắt đầu). Chỉ lệnh `CHUA_THUC_HIEN` → khác 400. Không đổi được `keHoachId`. Trường không gửi giữ nguyên; tổ đang lưu đã ngừng vẫn giữ được.
     Lệnh **từ kế hoạch**: sản phẩm + số lượng theo kế hoạch → gửi `danhSachSanPham` → 400; chỉ sửa tổ, `ngayYeuCau`, `ghiChu`.
     Lệnh **độc lập**: gửi `danhSachSanPham` → chuẩn hoá như bước 1 rồi thay toàn bộ dòng (`soLuongDaLam = 0`); lệnh đã có phiếu QC (kể cả nháp —
     phiếu gắn theo từng sản phẩm của lệnh) → 400.
- **Output:** `201 / 200 { id, maLenh, keHoachId, keHoach: { id, maKeHoach, trangThai }, toSanXuatId, toSanXuat: { id, maTo, tenTo }, ngayPhatLenh, ngayYeuCau, ghiChu, trangThai,
  nguoiPhatLenh: { id, hoTen }, danhSachSanPham: [{ sanPhamId, sanPham: {…}, soLuongYeuCau, soLuongDaLam, soLuongDat, soLuongHuy, soLuongSuaLai }] }` ·
  `400` *"Cần có ít nhất một sản phẩm"* / *"Chỉ phát lệnh từ kế hoạch đã duyệt"* / *"Kế hoạch đã được phát lệnh (LS-…)"* / *"Vui lòng chọn tổ sản xuất"* /
  *"Tổ "…" đã ngừng sử dụng"* / sửa: *"Lệnh … đã bắt đầu thực hiện — chỉ sửa được lệnh chưa thực hiện"* /
  *"Lệnh … phát từ kế hoạch … — sản phẩm và số lượng theo kế hoạch, không sửa ở lệnh"* /
  *"Không đổi được kế hoạch của lệnh — hãy xoá lệnh này và phát lệnh mới"* / *"Lệnh … đã có phiếu kiểm tra chất lượng — không đổi sản phẩm được"* ·
  `404` *"Không tìm thấy kế hoạch sản xuất"* / *"Không tìm thấy lệnh sản xuất"*

### F4.2 Cập nhật tiến độ
`PATCH /api/lenhsx/:id/tiendo` · Quyền: `ADMIN, QUAN_DOC` · Story: US-QD-05 AC1, AC2, AC4, AC5

- **Input:** `{ capNhat: [{ sanPhamId, soLuongDaLam }] }`.
- **Processing:**
  1. Mảng rỗng → 400. Transaction, **khoá dòng lệnh trước** (cùng khoá với F4.4). Lệnh `HOAN_THANH` / `DA_HUY` → 400.
  2. Sản phẩm không thuộc lệnh → 400. `soLuongDaLam` không nguyên → 400; < 0 hoặc > `soLuongYeuCau` → 400 🔧 *(bản đang chạy cắt âm thầm)*.
  3. `UPDATE LenhSX_SanPham SET soLuongDaLam`.
  4. Tính trạng thái bằng **cùng hàm F4.5** (một chỗ duy nhất tính trạng thái lệnh): làm đủ mà QC chưa kết luận hết → **`CHO_QC`**
     (tổ báo đủ số không bao giờ tự đóng lệnh); có dòng `daLam > 0` → `DANG_THUC_HIEN`. Số QC đã ghi được cắt lại theo số đã làm mới.
- **Output:** `200 { …lenh }` · `400` *"Số lượng đã làm phải từ 0 đến số lượng yêu cầu"* / *"Không thể cập nhật lệnh đã hoàn thành hoặc bị hủy"* /
  *"Sản phẩm ID … không thuộc lệnh LS-…"* · `404`

### F4.3 Đổi trạng thái lệnh bằng tay
`PATCH /api/lenhsx/:id/trangthai`, `DELETE /api/lenhsx/:id` · Quyền: đổi trạng thái — `ADMIN, QUAN_DOC`; xoá — `ADMIN` · Story: US-QD-05 AC3

- **Input:** `{ trangThai }`.
- **Processing:** giá trị ngoài 5 trạng thái → 400. **Chỉ đặt tay được `HOAN_THANH` hoặc `DA_HUY`** 🔧 — ba trạng thái còn lại do hệ thống tự tính
  từ tiến độ + kết quả QC (F4.5); bản gốc cho đặt tay cả 5 (đặt được *Chưa thực hiện* cho lệnh đã làm 20 cái). `HOAN_THANH`, `DA_HUY` là trạng thái
  **cuối** → đổi tiếp → 400.
  Sang `HOAN_THANH` (dùng khi tổ làm thiếu số nhưng QC đã kết luận hết): chưa làm sản phẩm nào → 400 (huỷ thay vì hoàn thành); còn dòng
  `soLuongDat + soLuongHuy < soLuongDaLam` → 400 — **chốt chặn để vòng QC không bị vô hiệu bằng một cú bấm**.
  Lệnh sang `HOAN_THANH` mà có `keHoachId` → kế hoạch sang `HOAN_THANH` trong cùng transaction (Q1).
  Sang `DA_HUY` → kế hoạch **giữ `DA_DUYET`** (vẫn giữ chỗ vật tư) → phát được lệnh khác cho kế hoạch đó.
  Xoá: chỉ khi lệnh `CHUA_THUC_HIEN` / `DA_HUY`; dòng sản phẩm xoá theo `ON DELETE CASCADE`; lệnh đã có phiếu QC → CSDL chặn FK → 400.
- **Output:** `200 { …lenh }` · `400` *"Chưa thể hoàn thành: còn hàng chưa có kết luận QC. Hãy nhập phiếu kiểm định đầu ra cho lệnh này."* /
  *"Trạng thái không hợp lệ"* / *"Trạng thái này do hệ thống tự tính theo tiến độ và kết quả QC — chỉ đặt tay được Hoàn thành hoặc Đã huỷ"* /
  *"Lệnh đã hoàn thành hoặc đã huỷ — không đổi trạng thái được nữa"* / *"Lệnh chưa có sản phẩm nào được làm — hãy huỷ lệnh thay vì hoàn thành"* /
  *"Chỉ xóa được lệnh chưa thực hiện hoặc đã hủy"* / *"Lệnh đã có phiếu kiểm tra chất lượng — không xoá được, hãy giữ ở trạng thái Đã huỷ"* ·
  xoá: `200 { message: "Đã xóa lệnh sản xuất" }` · `404`

### F4.4 Lập / sửa / xoá phiếu kiểm tra chất lượng (đầu vào, xuất kho, đầu ra)
`POST /api/qaqc`, `PUT /api/qaqc/:id`, `DELETE /api/qaqc/:id` 🔧 *(04/11)*, `GET /api/qaqc` · Quyền: `ADMIN, QA_QC` · Story: US-QC-01, QC-02, QC-03, QC-05

- **Input:** `{ loaiKiemDinh, hinhThucKiem, ketQua, phieuThamChieu?, lenhSanXuatId?, phieuDeNghiId?, ghiChu?, danhSachKiemTra: [{ hangHoaId, soLuongLo, soLuongKiemTra, soLuongDat, soLuongSuaLai, soLuongHuy, loaiLoi? }] }`
  — `loaiKiemDinh` ∈ `DAU_VAO | XUAT_KHO | DAU_RA` (loại `HANG_TRA_LAI` xem F4.6); `hinhThucKiem` ∈ `TOAN_BO | XAC_SUAT`;
  `ketQua` ∈ `DAT | KHONG_DAT | DUYET_MOT_PHAN | CHO_KIEM_TRA`; số lượng nguyên ≥ 0, `soLuongKiemTra` ≥ 1.
- **Processing:**
  1. Danh sách rỗng → 400. Có `lenhSanXuatId` mà loại khác `DAU_RA` → 400 (CSDL: `CK_QC_lenhChiDauRa`). Lệnh không tồn tại → 400.
     `phieuDeNghiId` chỉ cho `XUAT_KHO` / `HANG_TRA_LAI`, `nhaCungCapId` / `soLuongTraNCC` chỉ cho `HANG_TRA_LAI` (F4.6) → 400.
  2. `XUAT_KHO`: bắt buộc `phieuDeNghiId` (CSDL: `CK_QC_xuatKhoCanPDN`), phiếu phải là `XUAT_NVL` và đã `DA_DUYET` trở đi.
  3. Gắn lệnh (`DAU_RA`): lệnh `DA_HUY` → 400; lệnh **`HOAN_THANH` → khoá**, không thêm / sửa phiếu gắn lệnh đó 🔧 (kế hoạch của nó đã
     *Hoàn thành* — trạng thái cuối, mở lại lệnh sẽ làm hai bên lệch nhau). Mặt hàng **không thuộc lệnh** → 400 🔧 (bản gốc âm thầm bỏ qua dòng đó).
  4. Từng dòng: `XAC_SUAT` → `soLuongLo ≥ soLuongKiemTra`; `TOAN_BO` → máy chủ tự đặt `soLuongLo = soLuongKiemTra`.
  5. Phiếu **đã kết luận** (`ketQua ≠ CHO_KIEM_TRA`): `dat + suaLai + huy = soLuongKiemTra` — phiếu nháp được để trống.
  6. Máy chủ tự tính `soLuongLoi = suaLai + huy` (CSDL: `CK_QCCT_soLuongLoi` — không cho nhập tay lệch).
  7. Transaction, **khoá dòng lệnh trước khi ghi** (`UPDLOCK, HOLDLOCK`): `INSERT/UPDATE KiemTraChatLuong` (`maKiemTra` từ sequence) +
     `QC_ChiTiet`; nếu gắn lệnh → gọi **F4.5** trong cùng transaction. Sửa (`PUT`): thay toàn bộ nội dung, giữ người kiểm; phiếu chuyển sang lệnh
     khác → khoá và tính lại **cả** lệnh cũ lẫn lệnh mới.
  8. `DAU_VAO`, `XUAT_KHO`: **không động kho**.
  9. **Lưu nháp / sửa / xoá** (US-QC-05): giao diện có nút *Lưu nháp* (gửi `ketQua = CHO_KIEM_TRA`) và *Sửa* trên danh sách — sửa dùng `PUT` ở bước 7,
     phiếu đã ghi kho chỉ mở ô ghi chú (F4.6 bước 1). **Xoá** (`DELETE`): transaction, khoá dòng phiếu (đang có người chuyển nháp sang kết luận thì
     lần xoá chờ rồi thấy đã kết luận); **chỉ phiếu nháp** — chưa bao giờ được cộng vào lệnh (F4.5 bỏ nháp) hay ghi kho (F4.6 chỉ ghi khi kết luận)
     nên xoá không làm lệch số nào; dòng `QC_ChiTiet` xoá theo `ON DELETE CASCADE`. Phiếu đã kết luận giữ lại làm chứng từ → 400.
- **Output:** `201 / 200 { id, maKiemTra, loaiKiemDinh, hinhThucKiem, ketQua, nguoiKiem: { id, hoTen }, lenhSanXuat: { id, maLenh, … },
  phieuDeNghi: { id, maPhieu, … }, danhSachKiemTra: [{ hangHoaId, hangHoa: {…}, soLuongLo, soLuongKiemTra, soLuongDat, soLuongSuaLai,
  soLuongHuy, soLuongLoi, loaiLoi }] }` · xem: `GET ?loaiKiemDinh= &ketQua= &lenhSanXuatId= &fromDate= &toDate= &page=` ·
  `400` *"Dòng n: đạt (…) + sửa lại (…) + huỷ (…) phải bằng số kiểm tra (…)"* / *"Dòng n: cỡ lô (…) phải lớn hơn hoặc bằng số mẫu kiểm (…)"* /
  *"Chỉ phiếu kiểm ĐẦU RA mới gắn được với lệnh sản xuất"* / *"Phiếu kiểm hàng xuất kho phải chọn phiếu Xuất NVL"* /
  *"Phiếu được kiểm phải là phiếu Xuất NVL"* / *"Phiếu … chưa được duyệt xuất"* / *"Không tìm thấy lệnh sản xuất được tham chiếu"* /
  *"Lệnh LS-… đã hoàn thành — không thêm / sửa kết quả QC được nữa"* / *"Dòng n: [mã] tên không thuộc lệnh LS-…"* /
  xoá: *"Phiếu … đã kết luận — chỉ xoá được phiếu nháp (Chờ kiểm tra)"* · xoá được: `200 { message: "Đã xoá phiếu nháp QC-…" }` ·
  `404` *"Không tìm thấy phiếu kiểm tra chất lượng"*

### F4.5 Đồng bộ kết quả QC vào lệnh *(dịch vụ nội bộ — không có API)*
`dongBoKetQuaQC(lenhId, transaction)` · Story: US-QC-03 AC1, AC2, AC5

- **Input:** `lenhId`.
- **Processing:**
  1. Lệnh `DA_HUY` / `HOAN_THANH` → giữ nguyên. Người gọi đã **khoá dòng lệnh ở đầu transaction** — hai phiếu QC cùng lúc cho một lệnh
     cộng lần lượt (bỏ khoá: SQL Server phát hiện deadlock và huỷ một yêu cầu — đã thử).
  2. Cộng `soLuongDat`, `soLuongHuy`, `soLuongSuaLai` theo `hangHoaId` từ `QC_ChiTiet` của các phiếu `DAU_RA` gắn lệnh **có `ketQua` ∈ DAT / KHONG_DAT / DUYET_MOT_PHAN** — **bỏ phiếu nháp** 🔧.
  3. Mỗi dòng sản phẩm: `soLuongDat = min(Σđạt, daLam)`; `soLuongHuy = min(Σhuỷ, daLam − đạt)` (không để QC vượt số đã làm);
     `soLuongSuaLai = min(Σsửa lại, daLam − đạt − huỷ)` — chỉ phần **chưa có kết luận cuối** (kiểm lại đạt rồi thì không còn đếm là đang sửa).
  4. Trạng thái: làm đủ **và** `đạt + huỷ ≥ đã làm` ở mọi dòng → `HOAN_THANH`; làm đủ → `CHO_QC`; có tiến độ → `DANG_THUC_HIEN`; còn lại → `CHUA_THUC_HIEN`.
     Lệnh vừa sang `HOAN_THANH` và có `keHoachId` → kế hoạch sang `HOAN_THANH`, vật tư thôi giữ chỗ (Q1).
- **Output:** lệnh đã cập nhật (trả cho F4.4 / F4.6).
- **Vì sao "sửa lại" không cộng vào kết quả cuối:** một sản phẩm sửa lại được kiểm nhiều lần qua nhiều phiếu, nhưng chỉ có **2 kết cục cuối — đạt hoặc huỷ**, và chỉ được tính một lần ở lần kiểm cuối → không đếm trùng.

### F4.6 Xử lý hàng NVL trả lại
`POST /api/qaqc`, `PUT /api/qaqc/:id` với `loaiKiemDinh = 'HANG_TRA_LAI'` · Quyền: `ADMIN, QA_QC` · Story: US-QC-04

- **Input:** như F4.4, cộng `phieuDeNghiId` (phiếu `PDTL`), `nhaCungCapId?`, mỗi dòng thêm `soLuongTraNCC`. Bắt buộc `hinhThucKiem = 'TOAN_BO'` (CSDL: `CK_QC_traLaiToanBo`).
- **Processing — một transaction, khoá phiếu sau khi ghi kho:**
  1. Sửa (`PUT`): khoá dòng phiếu QC trước khi đọc (hai lần lưu cùng lúc một phiếu nháp không ghi kho hai lần). Phiếu đã `daGhiKho = 1`:
     gửi lại **đúng số liệu cũ** (loại, kết luận, phiếu liên kết, NCC, từng dòng hàng + số) thì chỉ cập nhật ghi chú; khác bất cứ chỗ nào → 400 🔧
     (không thêm API riêng cho ghi chú).
  2. **Khoá phiếu `PDTL`** (`UPDLOCK, HOLDLOCK`) trước khi tính: hai phiếu QC cùng lúc không cùng "thấy" một lượng chờ QC (bỏ khoá: cả hai cùng
     kết luận đủ số — đã thử). Phiếu `PDTL` phải tồn tại, đúng loại `TRA_LAI_SX`, đã `HOAN_THANH` (hàng đã vào cách ly).
  3. Mỗi mặt hàng phải có trong phiếu `PDTL`; Σ `soLuongKiemTra` theo mã ≤ `choQC`, với
     `choQC = đã trả − Σ(đạt + huỷ + trả NCC)` của các phiếu QC đã kết luận khác ("sửa lại" vẫn là chờ). Phiếu đã kết luận:
     `đạt + sửa lại + huỷ + trả NCC = số kiểm tra`; máy chủ tự tính `soLuongLoi = sửa lại + huỷ + trả NCC`.
  4. Có `soLuongTraNCC > 0` mà không chọn NCC → 400; NCC phải là đối tác **loại NCC đang hoạt động** 🔧 (bản gốc chỉ kiểm có tồn tại).
     `soLuongTraNCC` chỉ hợp lệ ở loại này (CSDL: `CK_QC_nccChiTraLai`).
  5. Phiếu **đã kết luận** → mỗi hướng xử lý sinh **một** phiếu kho qua `lapPhieuKhoHeThong()` (→ **F5.0**), `phieuThamChieu = mã PDTL`:
     - đạt → `GIAI_PHONG_CACH_LY` (mã `PCL-xxxx`): mỗi dòng **xuất ô cách ly + nhập ô thường** đúng bằng giá vừa xuất ra (giá đang nằm trong cách ly
       = giá lúc xuất gốc) → giá trị chuyển từ ô này sang ô kia, bình quân tồn thường tính lại như một lần nhập;
     - trả NCC → `XUAT_TRA_NCC` (xuất ô cách ly, `doiTac` = tên NCC);
     - huỷ → `XUAT_HUY` (xuất ô cách ly);
     - sửa lại → **không sinh phiếu**, hàng vẫn nằm cách ly chờ phiếu kiểm lại.
     Phiếu **nháp** (`CHO_KIEM_TRA`) không động kho; sửa thành kết luận thì ghi kho đúng lúc đó.
  6. Ghi `QC_PhieuKhoSinhRa`, đặt `daGhiKho = 1` (kể cả khi toàn bộ là "sửa lại" — kiểm lại bằng phiếu mới), commit.
- **Output:** `201 / 200 { …phieu, nhaCungCap: { id, maDoiTac, tenDoiTac }, daGhiKho, phieuKhoSinhRa: [{ id, maPhieu, loaiPhieu }] }` ·
  `400` *"Có hàng trả nhà cung cấp — phải chọn nhà cung cấp"* / *"[ma] ten: kiểm X vượt số đang chờ xử lý Y"* /
  *"Phiếu PDTL-… chưa hoàn tất — hàng chưa vào khu cách ly"* / *"Phiếu đã ghi kho (đã sinh phiếu nhập/xuất) — chỉ sửa được ghi chú. Sai sót thì lập phiếu kho điều chỉnh."* /
  *"Dòng n: chỉ phiếu xử lý hàng trả lại mới ghi được trả nhà cung cấp"* / *"Phiếu xử lý hàng trả lại phải chọn phiếu trả lại (PDTL)"* /
  *"Phiếu được xử lý phải là phiếu Trả lại sản xuất"* / *"Phiếu xử lý hàng trả lại phải kiểm toàn bộ — từng cái đều cần kết luận"* /
  *"Nhà cung cấp phải là đối tác loại NCC đang hoạt động"* / *"Dòng n: [ma] ten không có trong phiếu PDTL-…"* /
  *"Dòng n: đạt (…) + sửa lại (…) + huỷ (…) + trả NCC (…) phải bằng số kiểm tra (…)"*

---

## MOD-5 · Kho & Phiếu đề nghị

### F5.0 Ghi một biến động kho *(dịch vụ lõi — điểm ghi kho DUY NHẤT)*
`ghiBienDongKho({ hangHoaId, soLuong, laNhap, loaiTon, donGiaNhap?, donGiaXuat?, phieuId, nguoiThucHien, dienGiai }, transaction)` · Dùng bởi F4.6, F5.1, F5.5, F5.7, F5.8

- **Input:** như trên; `loaiTon` ∈ `THUONG | CACH_LY`; `soLuong` > 0.
- **Processing** (luôn chạy **bên trong transaction của người gọi**):
  1. `SELECT … FROM TonKho WITH (UPDLOCK, HOLDLOCK) WHERE hangHoaId = @id` — **khoá dòng tồn kho** tới khi transaction kết thúc,
     để hai phiếu xuất cùng lúc không cùng đọc một "tồn trước" rồi cùng trừ. `HOLDLOCK` (thay `ROWLOCK` như dự kiến ban đầu) khoá cả
     **khoảng khoá** khi dòng chưa tồn tại → hai người nhập lần đầu cùng lúc không tạo trùng dòng tồn. Chưa có dòng → `INSERT` dòng 0.
     Kiểm thử tất định: `tests/mod5.phieuNhapXuat.test.js` (bỏ khoá thì cả 2 ca đồng thời đều hỏng — đã thử).
  2. Lấy ô theo `loaiTon`: thường (`soLuong`, `giaTriTon`, `donGiaBinhQuan`) hoặc cách ly (`soLuongCachLy`, `giaTriCachLy`).
  3. Xuất mà `tonTruoc < soLuong` → **ném lỗi** → người gọi rollback toàn bộ.
  4. Tính giá vốn bằng **`tinhGiaVon()`** — công thức duy nhất trong hệ thống:
     - **Nhập:** `donGiaVon = donGiaNhap > 0 ? donGiaNhap : donGiaBinhQuan hiện hành`;
       `giaTriSau = giaTriTruoc + soLuong × donGiaVon`; `donGiaBinhQuan = giaTriSau / tonSau`.
     - **Xuất:** `donGiaVon = donGiaBinhQuan hiện hành` (không đổi sau khi xuất); `giaTriSau = giaTriTruoc − soLuong × donGiaVon`;
       **`tonSau = 0` ⇒ `giaTriSau = 0`** (không để đọng số lẻ do làm tròn).
     - **Xuất đảo** *(v7, chỉ F5.7 — huỷ phiếu nhập)*: `donGiaXuat > 0` ⇒ `donGiaVon = donGiaXuat` (đơn giá của phiếu nhập bị huỷ), bình quân tính lại
       `= giaTriSau / tonSau`. Giá trị tồn ít hơn `soLuong × donGiaXuat` → ném lỗi (lớp an toàn cuối — F5.7 đã chặn trường hợp này từ trước).
     - Làm tròn: đơn giá 4 số lẻ, tiền 2 số lẻ. Ô **cách ly** giữ giá lúc nhập vào, **không pha** vào bình quân của ô thường.
  5. `UPDATE TonKho` + `INSERT TheKho (loaiGiaoDich, loaiTon, soLuongGiaoDich, tonTruoc, tonSau, donGiaVon, thanhTienVon, …)`.
     CSDL tự kiểm lần cuối: `CK_TonKho_khongAm` (tồn không âm), `CK_TheKho_lienHoan` (`tonSau = tonTruoc ± soLuong`).
- **Output:** `{ dongTheKho }` hoặc lỗi *"Hàng hoá [ma] ten không đủ tồn kho{ cách ly} (Hiện có: X, Cần: Y)"*.
- **Ví dụ kiểm thử (US-TK-01, TK-02):** tồn 100 × 10.000 → nhập 50 × 13.000 → **150 / 1.650.000 đ / BQ 11.000** → xuất 30 → **120 / 1.320.000 đ / BQ 11.000** → xuất hết → **0 / 0 đ**.

### F5.1 Lập phiếu nhập / xuất kho trực tiếp
`POST /api/phieunhapxuat`, `GET /api/phieunhapxuat(/:id)` · Quyền: tạo — `ADMIN, THU_KHO`; xem — `ADMIN, THU_KHO, QUAN_DOC` · Story: US-TK-01, TK-02

- **Input:** `{ loaiPhieu, ngayThucHien?, phieuThamChieu?, toSanXuatId?, doiTac?, ghiChu?, danhSachHang: [{ hangHoaId, soLuong, donGia?, soLuongMua?, donViMua?, donGiaMua?, quyCachLo? }] }`
  — `toSanXuatId` (tuỳ chọn, khoá ngoại `FK_PNX_To`) chỉ ghi cho `NHAP_SAN_XUAT` / `XUAT_SAN_XUAT`, loại khác bỏ qua;
  — `loaiPhieu` ∈ `NHAP_MUA | NHAP_SAN_XUAT | NHAP_KHAC | XUAT_SAN_XUAT | XUAT_BAN | XUAT_KHAC` (S5; 4 loại của vòng hàng trả lại và 2 loại phiếu đảo — S7 — **chỉ hệ thống sinh**);
  `soLuong` > 0 tính theo **đơn vị tồn**; `NHAP_MUA` bắt buộc `donGia` > 0.
- **Processing:**
  1. Kiểm validator → 400 (`loaiPhieu` ngoài danh sách → *"Loại phiếu không hợp lệ"*).
  2. **Quy đổi đơn vị mua** (chỉ `NHAP_MUA`, hàng có `kieuQuyDoi ≠ KHONG`, có `soLuongMua`):
     đơn giá cơ sở = `soLuongMua × donGiaMua / soLuong` — **máy chủ tự tính**, không tin số trình duyệt gửi. Ví dụ: mua 2 cuộn × 1.500.000 đ, đo được 98 m → 30.612,2449 đ/m.
  3. Transaction: `INSERT PhieuNhapXuat` (`maPhieu` = `PN-xxxx` / `PX-xxxx` từ sequence, `trangThai = 'HOAN_THANH'`) + `PhieuNhapXuat_ChiTiet`;
     mỗi dòng gọi **F5.0** (`loaiTon = 'THUONG'`). Một dòng lỗi → rollback cả phiếu.
- **Output:** `201 { …phieu, danhSachHang }` · `400` *"Phiếu nhập mua bắt buộc nhập đơn giá lớn hơn 0"* / *"Số lượng phải lớn hơn 0"* / *"Danh sách hàng hóa không được để trống"* / *"Hàng hoá [ma] … không đủ tồn kho (Hiện có: X, Cần: Y)"* · `404`

### F5.2 Lập / sửa / xoá phiếu đề nghị
`POST /api/phieudenghi`, `PUT /api/phieudenghi/:id`, `DELETE /api/phieudenghi/:id` 🔧 *(04/11)*, `GET /api/phieudenghi(/:id)` · Quyền: `ADMIN, THU_KHO, QUAN_DOC` 🔧, `TO_TRUONG` (v6 — tổ mình) (QA_QC chỉ **đọc** để chọn phiếu khi kiểm); xoá — thêm điều kiện **người lập hoặc ADMIN** · Story: US-QD-06, TK-05 AC2, AC4, AC5, US-TT-01, US-TT-02

- **Input:** `{ loaiPhieu, ngay?, nguoiDeNghi, toSanXuatId, khoXuatId, lyDo, ghiChu?, khoNhapId?, phuongTienVC?, benChiuPhiVC?, maSoThue?, soDienThoai?, phieuXuatGocId?, phieuTraLaiId?, danhSachHang: [{ hangHoaId, slCan, ghiChu? }] }`
  — S4: **bộ phận = tổ sản xuất** (`toSanXuatId`, bắt buộc với `XUAT_NVL` / `TRA_LAI_SX` — `CK_PDN_toBatBuoc`); `khoXuatId` bắt buộc
  (với phiếu nhập là kho **nhận**); `khoNhapId` chỉ `XUAT_DIEU_CHUYEN`, bắt buộc và khác kho xuất (`CK_PDN_khoNhap`) — loại khác gửi thì bỏ qua.
  Bản gốc cho gõ tay bộ phận / kho (ô *"Khác…"*) → chuỗi tự do; bản đồ án chỉ chọn từ danh mục 🔧;
  — `loaiPhieu` ∈ `XUAT_NVL | XUAT_DIEU_CHUYEN | XUAT_BAN | NHAP_NVL | TRA_LAI_SX`; `hangHoaId` **bắt buộc** 🔧 (bản gốc cho dòng gõ tay tên hàng → tới lúc
  hoàn tất mới báo "chưa liên kết hàng hoá", phiếu kẹt ở *Đã duyệt*); `slCan` > 0.
  Lọc danh sách (**luôn phân trang**): `?loaiPhieu=&trangThai=A,B&fromDate=&toDate=&keyword=&phieuXuatGocId=&phieuTraLaiId=&page=&limit=`.
- **Processing:**
  1. Thiếu loại / danh sách rỗng → 400. `TRA_LAI_SX` thiếu `lyDo` hoặc `phieuXuatGocId` → 400 (CSDL: `CK_PDN_traLaiBatBuoc`).
     `phieuXuatGocId` chỉ cho `TRA_LAI_SX`, `phieuTraLaiId` chỉ cho `XUAT_NVL` → 400 (CSDL: `CK_PDN_xuatGoc`, `CK_PDN_traLai`).
  2. Chụp **snapshot** `maHang`, `tenHang`, `dvt` từ `HangHoa` vào dòng (phiếu in sau này không đổi khi danh mục đổi tên).
     Tổ / kho: phải có trong danh mục và đang dùng (sửa phiếu: giá trị đang lưu trỏ tới tổ / kho đã ngừng vẫn giữ được; trường không gửi giữ nguyên).
     Tìm `keyword` khớp mã phiếu, người đề nghị **hoặc tên tổ**.
  3. Transaction, **khoá phiếu liên kết** (gốc / phiếu trả lại — `UPDLOCK, HOLDLOCK`): hai phiếu cùng trả lại một phiếu gốc xét hạn mức lần lượt.
  4. **Hạn mức trả lại** (`TRA_LAI_SX`): phiếu gốc phải `XUAT_NVL` đã `HOAN_THANH`; mỗi mã phải có trong phiếu gốc và
     `số trả ≤ còn trả được = đã xuất − Σ trả (đã hoàn tất + đang chờ, trừ phiếu bị từ chối)`.
  5. **Hạn mức xuất bù** (`XUAT_NVL` có `phieuTraLaiId`): phiếu trả lại phải đã `HOAN_THANH`; mỗi mã:
     `số bù ≤ còn bù được = đã trả − Σ xuất bù (đã hoàn tất + đang chờ)` — **không chờ QC**.
     Số lượng mỗi dòng trong phép tính = `thucXuat > 0 ? thucXuat : slCan`. Lõi: `services/hanMucTraLai.js`.
  6. Tạo: `maPhieu` theo loại — `PDNX`, `PDDC`, `PDXB`, `PDNN`, `PDTL` + số từ sequence riêng; `trangThai = 'CHO_DUYET'`; **không động kho**.
  7. **Tổ trưởng** (v6, Q3) — kiểm theo dòng dữ liệu, sau khi route đã cho vai trò đi qua:
     - Lập: chỉ `XUAT_NVL` (cả xuất bù) / `TRA_LAI_SX` → loại khác 403; không gửi tổ → lấy tổ của tài khoản; gửi tổ khác → 403 (không âm thầm đổi);
       phiếu liên kết (`phieuXuatGocId` / `phieuTraLaiId`) phải của tổ mình → 403.
     - Danh sách: tự lọc `toSanXuatId = tổ của tài khoản` (kể cả phiếu Quản đốc lập cho tổ). Xem / sửa phiếu tổ khác → 403;
       sửa phiếu loại khác (vd xuất bán có bộ phận = tổ mình) → 403. Duyệt / từ chối / hoàn tất: route chỉ `ADMIN, THU_KHO` (F5.3–F5.5).
  8. Sửa: chỉ khi `CHO_DUYET` 🔧; `loaiPhieu`, `phieuXuatGocId`, `phieuTraLaiId` **không sửa được** (muốn đổi → từ chối, lập phiếu mới); kiểm lại hạn mức.
  9. **Xoá** (US-QD-06 AC7–AC9): transaction, khoá phiếu (Thủ kho bấm *Duyệt* cùng lúc thì một bên chờ rồi thấy trạng thái mới); tổ trưởng phiếu tổ khác → 403;
     chỉ `CHO_DUYET` → khác 400 (phiếu đã duyệt / từ chối giữ làm chứng từ — từ chối có ghi lý do); không phải người lập và không phải ADMIN → 403
     (Thủ kho bỏ phiếu người khác lập bằng F5.4). Phiếu đang được phiếu khác / phiếu QC tham chiếu → 400 (bình thường không xảy ra: trả lại, xuất bù, QC
     đều cần phiếu đã duyệt / hoàn tất). Dòng hàng xoá theo `ON DELETE CASCADE`; mã phiếu **không cấp lại** (S1 — sequence).
- **Output:** `201 / 200 { id, maPhieu, loaiPhieu, trangThai, …, toSanXuat: { id, maTo, tenTo }, khoXuat: { id, maKho, tenKho, diaChi }, khoNhap,
  nguoiTao: { id, hoTen }, nguoiDuyet, phieuXuatGoc: { id, maPhieu, trangThai },
  phieuTraLai: { id, maPhieu, … }, danhSachHang: [{ hangHoaId, maHang, tenHang, dvt, slCan, thucXuat, donGia, ghiChu }] }` · danh sách: `{ data, total, page, pages }` ·
  `403` *"Tổ trưởng chỉ lập phiếu xuất NVL hoặc trả lại hàng lỗi"* / *"Tổ trưởng chỉ lập phiếu cho tổ của mình"* /
  *"Phiếu liên kết thuộc tổ khác — tổ trưởng chỉ trả lại / xuất bù hàng của tổ mình"* / *"Tổ trưởng chỉ xem và sửa được phiếu của tổ mình"* /
  *"Tổ trưởng chỉ sửa phiếu xuất NVL hoặc trả lại hàng lỗi"* ·
  `400` *"Vui lòng chọn tổ sản xuất"* / *"Vui lòng chọn kho xuất"* (phiếu nhập: *"… kho nhận hàng"*) / *"Vui lòng chọn kho nhập"* /
  *"Kho nhập phải khác kho xuất"* / *"Không tìm thấy tổ sản xuất"* / *"Kho "…" đã ngừng sử dụng"* / *"Danh sách hàng không được để trống"* / *"Phiếu trả lại phải ghi lý do / mô tả lỗi"* / *"Phiếu trả lại phải chọn phiếu xuất NVL gốc"* /
  *"[ma] ten: trả X vượt số còn trả được Y (đã xuất …, đã/đang trả …)"* / *"Phiếu … chưa hoàn tất xuất kho — chưa có hàng để trả lại"* /
  *"[ma] ten không có trong phiếu …"* / *"[ma] ten: xuất bù X vượt số còn bù được Y (đã trả …, đã/đang bù …)"* /
  *"Phiếu … chưa hoàn tất nhập hàng trả lại — chưa xuất bù được"* / *"Chỉ sửa được phiếu đang chờ duyệt"* /
  *"Không đổi được loại phiếu / phiếu liên kết — hãy từ chối phiếu này và lập phiếu mới"* /
  xoá: *"Phiếu … không còn chờ duyệt — phiếu đã duyệt / từ chối giữ lại làm chứng từ, không xoá được"* /
  *"Phiếu … đang được phiếu khác tham chiếu — không xoá được"* · `403` xoá: *"Chỉ người lập phiếu hoặc Quản trị được xoá phiếu đề nghị"* ·
  xoá được: `200 { message: "Đã xoá phiếu PDNX-…" }` · `404` *"Không tìm thấy phiếu đề nghị"*

### F5.3 Duyệt phiếu đề nghị
`PUT /api/phieudenghi/:id/duyet` · Quyền: `ADMIN, THU_KHO` 🔧 · Story: US-TK-03 AC1, AC3, AC5

- **Input:** `{ danhSachHang: [{ thucXuat, donGia? }] }` — theo thứ tự dòng của phiếu; `thucXuat` ≥ 0; `donGia` > 0 bắt buộc với phiếu `NHAP_NVL` 🔧.
- **Processing:** transaction, khoá phiếu. Phiếu không `CHO_DUYET` → 400. `NHAP_NVL` có dòng thiếu đơn giá → 400. Ghi `thucXuat` (và `donGia`) từng dòng;
  **kiểm lại hạn mức** (F5.2 bước 4–5) với số thực xuất; `trangThai = 'DA_DUYET'`, `nguoiDuyet`, `ngayDuyet`. **Tồn kho chưa đổi.**
  Giao diện: Thủ kho gõ thực xuất / đơn giá ngay trong màn chi tiết phiếu lúc bấm *Duyệt* (bản gốc ghi trong form sửa — mà sửa chỉ dành cho phiếu chờ duyệt).
- **Output:** `200 { …phieu }` · `400` *"Phiếu không ở trạng thái chờ duyệt"* / *"Dòng n: phiếu nhập NVL bắt buộc nhập đơn giá lớn hơn 0"* / lỗi hạn mức · `403` · `404`

### F5.4 Từ chối phiếu đề nghị
`PUT /api/phieudenghi/:id/tuchoi` · Quyền: `ADMIN, THU_KHO` 🔧 · Story: US-TK-03 AC2, AC4

- **Input:** `{ lyDo? }`.
- **Processing:** phiếu `HOAN_THANH` → 400; đã `TU_CHOI` → 400; còn lại → `TU_CHOI`, ghi người + ngày xử lý, nối *"Từ chối: <lý do>"* vào ghi chú.
  Phiếu bị từ chối **không còn tính** vào hạn mức trả lại / xuất bù.
- **Output:** `200 { …phieu }` · `400` *"Không thể từ chối phiếu đã hoàn thành"* / *"Phiếu đã bị từ chối"* · `403` · `404`

### F5.5 Hoàn tất phiếu đề nghị — ghi kho
`PUT /api/phieudenghi/:id/hoantat` · Quyền: `ADMIN, THU_KHO` 🔧 · Story: US-TK-04, TK-05 AC1, AC6

- **Input:** `:id`.
- **Processing — một transaction:**
  1. Đọc phiếu **có khoá** (`UPDLOCK`) → bấm hai lần cùng lúc thì lần sau phải chờ, rồi thấy `HOAN_THANH`.
  2. Đã `HOAN_THANH` → 400; không phải `DA_DUYET` → 400.
  3. **Kiểm lại hạn mức NGAY TRONG transaction** — từ lúc duyệt tới giờ có thể phiếu khác đã hoàn tất trước (US-TK-05 AC6).
     Ở bước này **chỉ tính các phiếu ĐÃ hoàn tất** (khoá phiếu gốc / phiếu trả lại): ai hoàn tất trước được trước. Tính cả phiếu đang chờ như lúc lập
     thì hai phiếu cộng lại vượt hạn mức sẽ chặn lẫn nhau, không phiếu nào hoàn tất được (bản gốc bị như vậy).
  4. Số lượng mỗi dòng = `thucXuat > 0 ? thucXuat : slCan`; dòng chưa chọn hàng hoá / số ≤ 0 → lỗi.
  5. Ánh xạ loại phiếu → loại phiếu kho:

     | Phiếu đề nghị | Phiếu kho sinh ra | Ô tồn | Đơn giá |
     |---|---|---|---|
     | `XUAT_NVL` | `XUAT_SAN_XUAT` | thường | bình quân hiện hành |
     | `XUAT_DIEU_CHUYEN` | `XUAT_KHAC` (S5) | thường | bình quân hiện hành |
     | `XUAT_BAN` | `XUAT_BAN` | thường | bình quân hiện hành |
     | `NHAP_NVL` | `NHAP_MUA` 🔧 | thường | **có ô đơn giá trên phiếu đề nghị** — bắt buộc > 0 như mọi phiếu nhập mua |
     | `TRA_LAI_SX` | `NHAP_TRA_LAI` | **cách ly** | **đúng giá lúc xuất ở phiếu gốc** |

     🔧 Bản đang chạy sinh `NHAP_MUA` **với đơn giá 0** (phiếu đề nghị không có ô đơn giá) rồi cho kế thừa giá bình quân —
     trái quy tắc *"nhập mua bắt buộc đơn giá > 0"* và làm giá vốn không phản ánh giá mua thật. Bản đồ án thêm cột
     `donGia` vào `PhieuDeNghi_ChiTiet` (chỉ bắt buộc với `NHAP_NVL`), Thủ kho điền khi duyệt (F5.3).

  6. `lapPhieuKhoHeThong()` (`services/khoService.js`, dùng chung với F4.6): `INSERT PhieuNhapXuat` (`phieuThamChieu = maPhieu đề nghị`,
     `doiTac` = tên tổ, `toSanXuatId` = tổ của phiếu với `XUAT_SAN_XUAT`) + chi tiết; mỗi dòng gọi **F5.0**.
     Giá nhập cách ly của `TRA_LAI_SX` = bình quân đơn giá các dòng phiếu kho `XUAT_SAN_XUAT` có `phieuThamChieu = mã phiếu gốc` (do chính bước 6 ghi
     khi hoàn tất phiếu gốc — **liên kết bằng chuỗi mã**, `PhieuNhapXuat` không có khoá ngoại tới phiếu đề nghị); dữ liệu chuyển từ hệ cũ thiếu phiếu
     kho gốc → tạm lấy bình quân hiện hành.
  7. `UPDATE PhieuDeNghi SET trangThai = 'HOAN_THANH'`; commit. Bất kỳ dòng nào thiếu tồn → rollback, phiếu **vẫn `DA_DUYET`**.
- **Output:** `200 { …phieu, phieuKho: { id, maPhieu, loaiPhieu } }` · `400` *"Phiếu đã hoàn tất"* / *"Chỉ hoàn tất được phiếu đã duyệt"* / *"Hàng hoá [ma] … không đủ tồn kho (Hiện có: X, Cần: Y)"* / lỗi hạn mức · `403` · `404`
- Sau đó giao diện in phiếu A4: đầu phiếu lấy từ F2.4, tối thiểu 10 dòng, 4 ô ký.

### F5.6 Theo dõi phiếu xuất / phiếu trả lại
`GET /api/phieudenghi/:id/theo-doi` · Quyền: `ADMIN, THU_KHO, QUAN_DOC, QA_QC`, `TO_TRUONG` (phiếu tổ mình — khác → 403) · Story: US-TK-05 AC3, US-TT-02 AC2

- **Input:** `:id`.
- **Processing:**
  - Phiếu `XUAT_NVL`: theo mã — đã xuất, đã trả, đang trả, **còn trả được**; danh sách phiếu QC `XUAT_KHO` và phiếu trả lại.
  - Phiếu `TRA_LAI_SX`: theo mã — đã trả, đã / đang xuất bù, **còn bù được**, QC đạt / huỷ / trả NCC, **chờ QC**; danh sách phiếu QC và phiếu kho sinh ra.
  - Phiếu trả lại chưa hoàn tất → `choQC = 0`, `conXuatBu = 0` (hàng chưa vào cách ly).
  - Mọi loại: phiếu QC gắn phiếu này và **phiếu kho sinh ra** (khi hoàn tất + khi QC hàng trả lại kết luận — F4.6).
- **Output:** `200 { loaiPhieu, trangThai, theoHang: [{ hangHoaId, maHang, tenHang, dvt, daXuat, daTra, dangTra, conTraDuoc }
  | { …, daTra, daXuatBu, dangXuatBu, qcDat, qcHuy, qcTraNCC, choQC, conXuatBu }], phieuTraLai | phieuXuatBu: [{ id, maPhieu, trangThai, tongSoLuong }],
  phieuQC: [{ id, maKiemTra, hinhThucKiem, ketQua, tongMau, tongLo, … }], phieuKho: [{ id, maPhieu, loaiPhieu }] }` · `404`

### F5.7 Huỷ phiếu nhập / xuất kho lập sai bằng phiếu đảo *(v7 — 04/11)*
`POST /api/phieunhapxuat/:id/huy` 🔧 · Quyền: `ADMIN` (M0 P27) · Story: US-AD-06

- **Input:** `:id` + `{ lyDo }` — lý do bắt buộc, ≤ 500 ký tự.
- **Processing — một transaction, không xoá / sửa dòng nào đã ghi sổ:**
  1. Khoá dòng phiếu gốc (`UPDLOCK, HOLDLOCK`) — hai Quản trị bấm *Huỷ* cùng lúc thì người sau chờ rồi thấy phiếu đã có phiếu đảo
     (CSDL chặn lần nữa bằng `UX_PNX_PhieuGoc`). Không có phiếu → 404.
  2. Chỉ **phiếu lập tay** (F5.1): phiếu đảo → 400; loại hệ thống sinh (vòng hàng trả lại) → 400; phiếu có `phieuThamChieu` = mã một phiếu đề nghị
     hoặc nằm trong `QC_PhieuKhoSinhRa` → 400 (gắn với hạn mức trả lại / trạng thái phiếu nguồn — sửa ở nguồn). Đã có phiếu đảo → 400.
  3. **Huỷ phiếu nhập** — khoá các dòng `TonKho` của phiếu rồi kiểm: **chưa có dòng thẻ kho XUẤT (ô thường) nào của mặt hàng đó sau dòng NHẬP của phiếu**.
     Có rồi → 400: lần xuất đó đã lấy giá bình quân **có tính** phiếu này, trả lại đúng giá gốc lúc này sẽ làm méo giá vốn phần còn lại
     (vd tồn 100 × 10.000, nhập 50 × 13.000, xuất 90 → còn 60 trị giá 660.000; trả 50 × 13.000 thì 10 cái còn lại chỉ 1.000 đ/cái).
     Chưa xuất lần nào sau đó ⇒ trả đúng `số × đơn giá gốc` cho kho y như chưa từng có phiếu (các phiếu nhập sau vẫn giữ nguyên).
  4. `INSERT PhieuNhapXuat` loại **`XUAT_DAO`** (huỷ phiếu nhập, mã `PX`) / **`NHAP_DAO`** (huỷ phiếu xuất, mã `PN`), `phieuGocId` = phiếu gốc
     (`CK_PNX_dao`: phiếu đảo phải có gốc, phiếu thường không có), `phieuThamChieu` = mã phiếu gốc, `ghiChu = "Huỷ phiếu <mã>: <lý do>"`.
  5. Mỗi dòng của phiếu gốc gọi **F5.0** ngược chiều: huỷ nhập → xuất đảo `donGiaXuat` = đơn giá dòng gốc; huỷ xuất → nhập lại `donGiaNhap` = đơn giá
     vốn dòng gốc (dòng phiếu lưu **đơn giá vốn thực tế lúc ghi** — F5.1). Thẻ kho có thêm dòng *"Huỷ <mã>: <lý do>"*; tồn, giá trị, thẻ kho luôn khớp (K4).
  6. Báo cáo NXT (F6.3) tính **cả** phiếu gốc lẫn phiếu đảo (sổ không xoá dòng) — tác động ròng bằng 0. Danh sách phiếu trả kèm `phieuGoc` / `phieuDao`.
- **Output:** `201 { …phiếu đảo, loaiPhieu: XUAT_DAO | NHAP_DAO, phieuGoc: { id, maPhieu, loaiPhieu }, danhSachHang: [{ soLuong, donGia }] }` ·
  `400` *"Phải ghi lý do huỷ phiếu"* / *"Phiếu … đã được huỷ bằng phiếu …"* / *"Phiếu … là phiếu đảo — không huỷ phiếu đảo được"* /
  *"Phiếu … do hệ thống sinh khi QC xử lý hàng trả lại — sửa ở phiếu QC / phiếu đề nghị nguồn"* /
  *"Phiếu … sinh từ phiếu đề nghị … — không huỷ ở đây; hãy lập phiếu đề nghị trả lại / nhập lại"* / *"Phiếu … sinh từ kết luận QC — sửa ở phiếu QC nguồn"* /
  *"[ma] ten: đã có phiếu xuất … sau phiếu … — giá vốn của lần xuất đó đã tính cả phiếu này, huỷ sẽ làm sai giá vốn. Hãy lập phiếu điều chỉnh"* ·
  `403` · `404` *"Không tìm thấy phiếu"*
- **Ví dụ kiểm thử (US-AD-06 AC1, AC2):** tồn 100 × 10.000 → nhập sai 50 × 13.000 (150 / 1.650.000 / BQ 11.000) → huỷ → **100 / 1.000.000 / BQ 10.000**.
  Tồn 100 × 10.000 → xuất 30 → nhập 30 × 16.000 (100 / 1.180.000) → huỷ phiếu xuất → nhập đảo 30 × 10.000 → **130 / 1.480.000 / BQ 11.384,6154**.

---

### F5.8 Kiểm kê — điều chỉnh tồn kho *(16/11)*
`POST /api/tonkho/kiem-ke` 🔧 · Quyền: `ADMIN`, `THU_KHO` (M0 P28) · Story: US-TK-06

- **Input:** `{ ghiChu, items: [{ dong?, maHangHoa | hangHoaId, soLuongThucTe }] }` — lý do bắt buộc (≤ 500 ký tự). Giao diện dùng chung cho 3 thao tác:
  **sửa** tồn một mã, **xoá** tồn (số thực tế = 0), **nạp file Excel** kiểm kê.
- **Processing — KHÔNG sửa thẳng bảng `TonKho` (giữ D8: một đường ghi kho):**
  1. Kiểm mọi dòng: mã không có, mã lặp lại, số âm / không phải số → 400, không điều chỉnh dòng nào.
  2. Một transaction: khoá từng dòng tồn (`UPDLOCK, HOLDLOCK` — như F5.0) rồi tính `chênh lệch = thực tế − tồn thường` (làm tròn 4 số lẻ).
     Phiếu xuất chen vào giữa phải chờ, nên số điều chỉnh không sai.
  3. Các mã **thừa** gom vào **một** phiếu `NHAP_KHAC` (mã `PN`), các mã **thiếu** vào **một** phiếu `XUAT_KHAC` (mã `PX`), ghi từng dòng qua **F5.0**
     (`lapPhieuKhoHeThong`): nhập khác không có đơn giá → kế thừa giá bình quân hiện hành; xuất theo giá bình quân. Ghi chú / diễn giải thẻ kho = `"Kiểm kê: <lý do>"`.
     Mã trùng số → bỏ qua. Chỉ điều chỉnh **tồn thường**; tồn cách ly do QC xử lý (F4.6).
- **Output:** `200 { message, soTang, soGiam, khongDoi, phieuNhap, phieuXuat }` — *"Đã điều chỉnh N mã (tăng a, giảm b) — phiếu …"* hoặc
  *"Số thực tế trùng với tồn trên hệ thống — không có gì để điều chỉnh."* ·
  `400` *"Phải ghi lý do điều chỉnh tồn kho"* / `{ message: "Có N dòng lỗi — chưa điều chỉnh dòng nào. Hãy sửa rồi nạp lại.", dongLoi }` · `403`
- **Vì sao không có API "sửa tồn" trực tiếp:** bản gốc có `/tonkho/update`, `/init`, `/import-bulk` ghi đè số tồn — tồn đổi mà thẻ kho không có dòng nào,
  báo cáo N-X-T không khớp. Ở đây mọi thay đổi đều là chứng từ, huỷ được bằng phiếu đảo (F5.7).

## MOD-6 · Báo cáo *(chỉ đọc)*

### F6.1 Tồn kho hiện tại
`GET /api/tonkho` · Quyền: 4 vai trò văn phòng (`vanPhong` — tổ trưởng 403) · Story: US-CH-03 AC3

- **Input:** `?keyword=&loaiHangHoa=&duoiToiThieu=1&page=&limit=` — không có `page` → trả mảng (cùng quy ước các danh sách khác).
- **Processing:** `HangHoa LEFT JOIN TonKho` — mặt hàng chưa từng nhập cũng hiện (tồn 0); trả **tách** tồn thường và tồn cách ly;
  đánh dấu `duoiToiThieu` khi `tonToiThieu > 0` và tồn thường < tồn tối thiểu (bản gốc tô đỏ cứng "vật tư < 50" 🔧). Sắp theo loại, mã.
- **Output:** `200 [{ hangHoaId, hangHoa: { id, maHangHoa, tenHangHoa, donViTinh, loaiHangHoa, tonToiThieu }, soLuong, donGiaBinhQuan, giaTriTon,
  soLuongCachLy, giaTriCachLy, viTri, duoiToiThieu }]` · có `page` → `{ data, total, page, pages }`.
  Giữ hình dạng giao diện đang dùng (`item.hangHoa.maHangHoa`) — D4.

### F6.2 Thẻ kho một mặt hàng
`GET /api/tonkho/lichsu?maHangHoa=` · Quyền: 4 vai trò văn phòng · Story: US-CH-03 AC1

- **Input:** `maHangHoa` (bắt buộc), `?fromDate=&toDate=` (ngày chứng từ), `?loaiTon=THUONG|CACH_LY`, `?page=&limit=` (mặc định 25).
- **Processing:** `TheKho JOIN PhieuNhapXuat JOIN NguoiDung WHERE hangHoaId = @id ORDER BY Id DESC` — **thứ tự ghi sổ, mới ghi trước** 🔧.
  Không sắp theo ngày chứng từ: phiếu được ghi lùi ngày (F5.1) → sắp theo ngày thì tồn trước / tồn sau không còn nối tiếp.
  Tính liên hoàn đã được CSDL bảo đảm khi ghi (`CK_TheKho_lienHoan`) → **tồn sau dòng trước = tồn trước dòng sau** trong **cùng ô tồn**
  (thẻ kho có cả dòng ô thường lẫn ô cách ly — cột `loaiTon`). Khoảng ngày sai → 400 như F6.3.
- **Output:** `200 { hangHoa, tonHienTai, tonCachLy, total, page, pages, transactions: [{ id, ngayGiaoDich, loaiGiaoDich, loaiTon, soLuongGiaoDich,
  tonTruoc, tonSau, donGiaVon, thanhTienVon, phieuThamChieu, dienGiai, phieu: { id, maPhieu, loaiPhieu }, nguoiThucHien: { hoTen } }] }` —
  `tonHienTai = null` khi mặt hàng chưa từng có giao dịch · `400` *"Vui lòng nhập mã hàng hoá"* / *"Khoảng thời gian không hợp lệ"* ·
  `404` *"Không tìm thấy mã hàng hoá"*

### F6.3 Báo cáo nhập – xuất – tồn theo kỳ
`GET /api/tonkho/baocao?fromDate=&toDate=` · Quyền: 4 vai trò văn phòng · Story: US-CH-03 AC2, AC4

- **Input:** `fromDate`, `toDate` (YYYY-MM-DD, ngày chứng từ); mặc định từ đầu tới hôm nay.
- **Processing:**
  1. Ngày sai định dạng / không có thật (vd 30/02) hoặc `fromDate > toDate` → 400, không chạy truy vấn 🔧.
  2. **Một câu SQL** thay cho aggregation pipeline của MongoDB, **chỉ lấy `loaiTon = 'THUONG'`** (hàng cách ly không phải tồn dùng được;
     hàng đạt QC về tồn thường — `GIAI_PHONG_CACH_LY` — là một lần nhập):
     ```sql
     WITH Ky AS (
       SELECT hh.Id AS hangHoaId, hh.maHangHoa, hh.tenHangHoa, hh.donViTinh, hh.loaiHangHoa,
              ISNULL(SUM(CASE WHEN tk.ngayGiaoDich <  @tu THEN IIF(tk.loaiGiaoDich='NHAP', 1, -1) * tk.soLuongGiaoDich END), 0) AS tonDauKy,
              ISNULL(SUM(CASE WHEN tk.ngayGiaoDich >= @tu AND tk.loaiGiaoDich='NHAP' THEN tk.soLuongGiaoDich END), 0)    AS nhapTrongKy,
              ISNULL(SUM(CASE WHEN tk.ngayGiaoDich >= @tu AND tk.loaiGiaoDich='XUAT' THEN tk.soLuongGiaoDich END), 0)    AS xuatTrongKy
       FROM   HangHoa hh LEFT JOIN TheKho tk
              ON tk.hangHoaId = hh.Id AND tk.loaiTon = 'THUONG' AND tk.ngayGiaoDich < DATEADD(DAY, 1, @den)
       GROUP BY hh.Id, hh.maHangHoa, hh.tenHangHoa, hh.donViTinh, hh.loaiHangHoa)
     SELECT *, tonDauKy + nhapTrongKy - xuatTrongKy AS tonCuoiKy
     FROM Ky WHERE tonDauKy <> 0 OR nhapTrongKy <> 0 OR xuatTrongKy <> 0   -- bỏ mã không có số liệu gì trong kỳ
     ```
  3. Kiểm chéo: với kỳ kết thúc hôm nay, `tonCuoiKy` phải bằng `TonKho.soLuong` (chỉ số **K4** ở Bước 1) — có ca kiểm thử trên toàn CSDL.
- **Output:** `200 [{ hangHoaId, maHangHoa, tenHangHoa, donViTinh, loaiHangHoa, tonDauKy, nhapTrongKy, xuatTrongKy, tonCuoiKy }]` (tên trường giữ như
  giao diện đang dùng — D4) · `400` *"Khoảng thời gian không hợp lệ"*. Giao diện cho **xuất CSV** (UTF-8 có BOM để Excel đọc đúng tiếng Việt).

### F6.4 Tiến độ tổ *(v6 — trả lời Q3)*
`GET /api/dashboard/tien-do-to` 🔧 · Quyền: `TO_TRUONG` (tổ mình), `QUAN_DOC`, `ADMIN` · Story: US-TT-03

- *API **mới**: bản đang chạy không có vai trò tổ trưởng. Chỉ đọc — tổ trưởng **không** báo tiến độ (SV chốt), số đã làm vẫn do Quản đốc cập nhật (F4.2).*
- **Input:** Quản trị / Quản đốc: `?toSanXuatId=` (bắt buộc). Tổ trưởng: **bỏ qua** tham số, luôn lấy `req.user.toSanXuatId` — không xem được tổ khác.
- **Processing:**
  1. Không có tổ → 400; tổ không tồn tại → 404.
  2. Đếm: lệnh đang làm (`CHUA_THUC_HIEN` + `DANG_THUC_HIEN`), chờ QC, **hoàn thành trong tháng** (theo `updatedAt` — lệnh chỉ chuyển
     `HOAN_THANH` qua `lenh.update()` và sau đó không sửa được nữa), phiếu đề nghị của tổ đang chờ duyệt.
  3. Lệnh đang mở của tổ kèm từng sản phẩm: yêu cầu / đã làm / đạt / huỷ / sửa lại; `phanTramDaLam = Σ đã làm / Σ yêu cầu`,
     `phanTramDat = Σ đạt / Σ yêu cầu`; `quaHan` = hạn yêu cầu đã qua. Sắp theo hạn gần nhất, lệnh không hạn xuống cuối.
  4. 8 phiếu đề nghị gần nhất của tổ; phiếu trả lại đã hoàn tất kèm `choQC` (cùng phép tính F5.6).
- **Output:** `200 { to: { id, maTo, tenTo }, soLieu: { lenhDangLam, lenhChoQC, lenhHoanThanhThang, phieuChoDuyet },
  lenhDangMo: [{ id, maLenh, trangThai, keHoach, ngayPhatLenh, ngayYeuCau, quaHan, phanTramDaLam, phanTramDat,
  danhSachSanPham: [{ sanPham, soLuongYeuCau, soLuongDaLam, soLuongDat, soLuongHuy, soLuongSuaLai }] }],
  phieuGanDay: [{ id, maPhieu, loaiPhieu, ngay, trangThai, choQC }] }` · `400` *"Vui lòng chọn tổ sản xuất"* · `403` · `404` *"Không tìm thấy tổ sản xuất"*

> **Dashboard** (`GET /api/dashboard`, 4 vai trò văn phòng) — thuộc MOD-6, không có story riêng, **không tính** vào số API của SRS; đã làm cùng F6.1–F6.3 (02/11) vì là trang chủ
> mọi người vào đầu tiên (trước đó 404). Trả `{ tonKhoThap (top 10 tồn nhiều nhất), soMucCanhBao (dưới tồn tối thiểu — tính cả mã chưa từng
> nhập), giaTriTon: { thuong, cachLy }, khsxCount, lenhCount (đủ các trạng thái), qaqcStats (chỉ phiếu QC đã kết luận) }`; hình dạng giữ như bản gốc.

---

## 7. Ma trận truy vết Story → Chức năng

Mọi story của Bước 3 đều có chức năng hiện thực — dùng bảng này khi kiểm thử (M8) để biết chạy AC nào trên API nào.

| Story | Chức năng | | Story | Chức năng |
|---|---|---|---|---|
| US-CH-01 | F1.1, F1.6 | | US-QD-04 | F4.1 |
| US-CH-02 | F1.2 | | US-QD-05 | F4.2, F4.3 |
| US-CH-03 | F6.1, F6.2, F6.3 | | US-QD-06 | F5.2 |
| US-AD-01 | F1.3, F1.4 | | US-TK-01 | F5.1, F5.0 |
| US-AD-02 | F1.5, F1.6 | | US-TK-02 | F5.1, F5.0 |
| US-AD-03 | F3.4 | | US-TK-03 | F5.3, F5.4 |
| US-AD-04 | F2.1, F2.2 | | US-TK-04 | F5.5, F5.0 |
| US-AD-05 | F2.3, F2.4, F2.5 | | US-TK-05 | F5.2, F5.5, F5.6 |
| US-QD-01 | F3.1 | | US-QC-01 | F4.4 |
| US-QD-02 | F3.2 | | US-QC-02 | F4.4 |
| US-QD-03 | F3.3, F3.5 | | US-QC-03 | F4.4, F4.5 |
| US-TT-01 | F5.2 | | US-QC-04 | F4.6, F5.0 |
| US-TT-02 | F5.2, F5.6, F1.6 | | US-TT-03 | F6.4 |
| US-AD-06 | F5.7, F5.0 | | US-QC-05 | F4.4, F4.5 |
| US-AD-07 | F2.6 | | US-QD-07 | F3.6, F3.1 |
| US-TK-06 | F5.8, F5.0 | | | |

**Thứ tự hiện thực (Bước 6)** — theo phụ thuộc, module sau chỉ cần module trước:
`MOD-1 → MOD-2 → MOD-5 (F5.0, F5.1) → MOD-3 → MOD-4 (F4.1–F4.5) → MOD-5 (F5.2–F5.6) → MOD-4 (F4.6) → MOD-6`
→ *(04/11, bổ sung sửa / xoá)* F4.4 xoá nháp, F5.2 xoá, F4.1 sửa lệnh → F5.7 (cần schema v7).
F5.0 làm sớm vì là lõi dùng chung; F4.6 làm sau F5.5 vì cần hàng đã vào cách ly.

---

## 8. Thay đổi CSDL phát sinh khi đặc tả

> ✅ **S1–S3 đã làm (2026-10-18)** — `schema.sql` v3 + `bom_mrp.sql`. ✅ **S5 (2026-10-29)** — v4. ✅ **S4 (2026-11-02)** — v5, chuyển sang khoá ngoại.
> ✅ **S6 (2026-11-02)** — v6, vai trò Tổ trưởng. ✅ **S7 (2026-11-04)** — v7, phiếu đảo. Cả bộ **52/52** ca kiểm thử đạt.
> Backend gọi: `EXEC dbo.sp_SinhMa @loai, @ma OUTPUT` (S1) · `SELECT duongDi FROM dbo.fn_VongLapBOM(@thanhPhamId, @vatTuId)` (S3).

| # | Thay đổi | Vì sao | Chức năng |
|---|---|---|---|
| S1 | Tạo `SEQUENCE` cho từng loại mã: `seq_KHSX`, `seq_LS`, `seq_QC`, `seq_PN`, `seq_PX`, `seq_PCL`, `seq_PDNX`, `seq_PDDC`, `seq_PDXB`, `seq_PDNN`, `seq_PDTL` | Mã không trùng kể cả sau khi xoá; an toàn khi hai người tạo cùng lúc | F3.3, F4.1, F4.4, F5.1, F5.2, F5.5 |
| S2 | Thêm cột `donGia DECIMAL(18,4) NOT NULL DEFAULT 0` + `CHECK (donGia >= 0)` vào `PhieuDeNghi_ChiTiet` | Phiếu đề nghị nhập NVL phải mang giá mua thật | F5.3, F5.5 |
| S3 | Hàm / thủ tục kiểm vòng lặp BOM khi lưu (CTE đệ quy đi xuôi từ vật tư) | Chặn vòng lặp ngay lúc nhập thay vì lúc bóc tách | F3.1 |
| S4 | ✅ *(v5)* Kho, tổ sản xuất chuyển từ **chuỗi tên** sang **khoá ngoại** (NO ACTION): `toSanXuatId` ở `HangHoa` (NULL được), `KeHoachSanXuat`, `LenhSanXuat` (NOT NULL), `PhieuNhapXuat` (NULL được); `PhieuDeNghi.boPhan / khoXuat / khoNhap` → `toSanXuatId`, `khoXuatId` (NOT NULL), `khoNhapId`. Thêm `CK_PDN_toBatBuoc` (xuất NVL / trả lại phải có tổ) và `CK_PDN_khoNhap` (chỉ điều chuyển có kho nhập, khác kho xuất). Thêm bảy khoá ngoại và hai CHECK so với v4 | Chuỗi tên: đổi tên tổ / kho không cập nhật phiếu cũ, gõ sai một chữ là thành "tổ khác", xoá phải tự đếm theo tên. Khoá ngoại: CSDL tự chặn xoá khi đang dùng, đổi tên hiện ngay mọi nơi. Giữ cách cũ cho `PhieuNhapXuat.doiTac` (đối tác ngoài, tự do) và `TonKho.viTri` (ô ghi chú vị trí) | F2.1, F2.3, F3.3, F4.1, F5.1, F5.2, F5.5 |
| S5 | Tách loại phiếu kho `KHAC` thành **`NHAP_KHAC`** (mã PN) và **`XUAT_KHAC`** (mã PX) trong `CK_PNX_loai` | Bản gốc: giao diện có cả "Nhập khác" lẫn "Xuất khác" nhưng cùng gửi `KHAC`, backend luôn coi là **xuất** → chọn "Nhập khác" lại bị **trừ kho**. Cần phiếu nhập khác cho kiểm kê thừa, tồn đầu kỳ. Chuyển dữ liệu cũ: `KHAC` → `XUAT_KHAC` (đúng cách bản gốc đã ghi kho) | F5.1, F5.5 |
| S6 | ✅ *(v6)* `NguoiDung.vaiTro` thêm `TO_TRUONG`; cột `NguoiDung.toSanXuatId` → `ToSanXuat` + `CK_NguoiDung_toTruong` (tổ trưởng gắn đúng một tổ, vai trò khác không gắn); `ToSanXuat` tạo trước `NguoiDung` | Trả lời Q3: tổ trưởng được lập phiếu đề nghị — cần biết tài khoản thuộc tổ nào để giới hạn phạm vi; tổ đang có tổ trưởng thì CSDL chặn xoá | F1.3, F1.4, F5.2, F5.6, F6.4 |

| S7 | ✅ *(v7)* `PhieuNhapXuat.loaiPhieu` thêm `XUAT_DAO` / `NHAP_DAO` (chỉ hệ thống sinh); cột `phieuGocId` → `PhieuNhapXuat` + `CK_PNX_dao` (phiếu đảo ⇔ có phiếu gốc), `CK_PNX_khacGoc` (không tự đảo), chỉ mục duy nhất có lọc `UX_PNX_PhieuGoc` (mỗi phiếu huỷ một lần). CSDL đang dùng nâng bằng `sql/nang-cap-v7.sql` (không mất dữ liệu) | SV yêu cầu Quản trị sửa được phiếu kho lập sai. Phiếu đã ghi sổ không xoá / sửa (sẽ lệch thẻ kho và giá vốn liên hoàn) → sinh phiếu ngược lại, giữ nguyên dấu vết | F5.7 |

Ca kiểm thử S1–S3: `sql/test_schema.sql` ca 27–36 · S5: ca 37–38 · S4: ca 39–43 · S6: ca 44–47 · S7: ca 48–52.
