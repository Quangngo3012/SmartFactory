# M2 — Xác thực & phân quyền (SRS: MOD-1 · Xác thực & Người dùng)

> **Trạng thái (26/10/2026): ✅ xong.** 8/8 API của MOD-1 chạy trên SQL Server · **28 ca kiểm thử MOD-1 đạt** (cả bộ: 48/48) ·
> giao diện Đăng nhập + Nhân sự chạy với API mới (đã thử trên trình duyệt).
> Đặc tả: `SRS.md` Bước 5 F1.1–F1.6 · story US-CH-01, CH-02, AD-01, AD-02.

## 1. Thành phần

| Lớp | File | Ghi chú |
|---|---|---|
| CSDL | `backend/models/NguoiDung.js` | Khớp bảng `dbo.NguoiDung`; mặc định **không đọc** cột `matKhau`, `toJSON()` cũng bỏ nó (2 lớp) |
| API | `routes/authRoutes.js` → `controllers/authController.js` | Giữ nguyên đường dẫn `/api/auth/*` |
| Bảo vệ | `middleware/authMiddleware.js` | `protect` (JWT + đọc lại tài khoản mỗi request), `admin`, `authorizeRoles(...)` |
| Kiểm dữ liệu | `validators/authValidators.js`, `middleware/validateRequest.js` | Câu lỗi tiếng Việt cho từng ô |
| Kiểm thử | `tests/mod1.xacThuc.test.js` (27 ca), `tests/mod1.gioiHanDangNhap.test.js` (1 ca) | Tên mỗi ca mang mã AC |
| Giao diện | `frontend/src/pages/UsersPage.jsx` | `_id` → `id`; thêm form **sửa tài khoản** (đổi vai trò, đặt lại mật khẩu); ẩn nút tự khoá / tự xoá |
| Dữ liệu mẫu | `DATN/sql/sample_data.sql` | 4 tài khoản demo (mỗi vai trò một), mật khẩu demo ghi trong chú thích file — chỉ dùng trên máy dev |

`Login.jsx`, `AuthContext.jsx`, tab Tài khoản của `SettingsPage.jsx` **không phải sửa**: phản hồi giữ đúng các trường giao diện đang dùng
(`hoTen`, `vaiTro`, `token`…), chỉ đổi `_id` → `id` mà các trang này không dùng.

## 2. API và phân quyền

| API | Quyền | Chức năng |
|---|---|---|
| `POST /api/auth/login` | công khai, 100 lần / 15 phút / IP | F1.1 |
| `PUT /api/auth/profile`, `PUT /api/auth/doi-mat-khau` | đã đăng nhập, chỉ sửa **chính mình** (id lấy từ token) | F1.2 |
| `POST /api/auth/register` | ADMIN | F1.3 |
| `GET /api/auth/users`, `PUT /api/auth/users/:id` 🔧 | ADMIN | F1.4 — API sửa là **mới** |
| `PUT /api/auth/users/:id/status`, `DELETE /api/auth/users/:id` | ADMIN | F1.5 |

## 3. Đối chiếu AC → ca kiểm thử

| Story | AC | Ca kiểm thử | Kết quả |
|---|---|---|:-:|
| US-CH-01 Đăng nhập | AC1 | đúng email + mật khẩu → token, vai trò, không trả mật khẩu · email viết hoa / có khoảng trắng | ✅ |
| | AC2 | sai mật khẩu và email không tồn tại → **cùng** thông báo · sai định dạng email → 400 | ✅ |
| | AC3 | bị khoá + đúng mật khẩu → "đã bị khóa" · bị khoá + sai mật khẩu → chỉ báo sai | ✅ |
| | AC4 | 101 lần / 15 phút → 429, câu có dấu | ✅ |
| | AC5 | token hết hạn / sai chữ ký / không token → 401 · đang làm thì bị khoá → request kế tiếp 401 | ✅ |
| US-CH-02 Đổi mật khẩu | AC1 | đổi được, lưu chuỗi băm `$2b$10$…`, mật khẩu cũ hết dùng | ✅ |
| | AC2 | sai mật khẩu cũ → 400 | ✅ |
| | AC3 | mật khẩu mới < 6 ký tự / để trống → 400 đúng câu | ✅ |
| | — | cập nhật họ tên chính mình; họ tên trống → 400 | ✅ |
| US-AD-01 Tạo tài khoản | AC1 | Hoạt động, mã `NV` + Id, mật khẩu băm, danh sách không có cột mật khẩu | ✅ |
| | AC2 | trùng email (kể cả khác chữ hoa) → 400 | ✅ |
| | AC3 | email sai / họ tên trống / mật khẩu ngắn / vai trò lạ → 400, số tài khoản không đổi | ✅ |
| | AC4 | Thủ kho gọi tạo tài khoản → 403 "Chỉ Admin…" | ✅ |
| | 🔧 | mã nhân viên của người đã xoá không cấp lại | ✅ |
| F1.4 Sửa tài khoản 🔧 | — | đổi vai trò + họ tên + đặt lại mật khẩu · để trống mật khẩu = giữ cũ · tự hạ vai trò → 400 · email trùng → 400 · id không có → 404 · id sai kiểu → 400 | ✅ |
| US-AD-02 Khoá tài khoản | AC1 | khoá → đúng câu; chứng từ đã lập vẫn giữ tên người lập | ✅ |
| | AC2 | mở khoá → đăng nhập lại được | ✅ |
| | AC3 | tự khoá chính mình → 400 | ✅ |
| | F1.5 | xoá: đã có chứng từ → 400 gợi ý khoá · tự xoá → 400 · chưa có chứng từ → xoá được | ✅ |
| Phân quyền (K7) | — | 3 vai trò không phải Quản trị × 5 route quản lý tài khoản → 403 · chưa đăng nhập × 7 route → 401 | ✅ |

## 4. Giải thích để phản biện

1. **Vì sao sai email và sai mật khẩu báo cùng một câu?** — Nếu báo "email không tồn tại", người ngoài thử dần sẽ biết email nào là nhân viên thật
   rồi chỉ việc dò mật khẩu. Hơn nữa, khi email không tồn tại, code **vẫn chạy bcrypt** với một chuỗi băm giả: bcrypt cố ý chậm (~70 ms), nếu bỏ qua
   thì phản hồi nhanh hơn hẳn và kẻ dò vẫn đoán được qua thời gian.
2. **Vì sao kiểm "bị khoá" SAU khi so mật khẩu?** — Kiểm trước thì ai gõ bừa mật khẩu cũng biết tài khoản nào đang bị khoá. Có ca kiểm thử riêng cho việc này.
3. **JWT không thu hồi được, vậy khoá tài khoản có tác dụng ngay không?** — Có. `protect` không chỉ kiểm chữ ký JWT mà **đọc lại tài khoản từ CSDL
   ở mỗi request**; tài khoản `TamKhoa` → 401 ngay request kế tiếp, dù token còn hạn 30 ngày. Đổi lại mỗi request tốn một câu `SELECT` theo khoá chính — rất nhẹ.
4. **bcrypt và salt 10 là gì?** — bcrypt là hàm băm một chiều có **muối** (chuỗi ngẫu nhiên riêng cho từng mật khẩu, nằm ngay trong chuỗi băm) → hai người
   cùng mật khẩu vẫn ra hai chuỗi băm khác nhau, bảng tra sẵn vô dụng. "10" là hệ số chi phí: 2¹⁰ vòng lặp, đủ chậm để dò hàng loạt rất tốn kém.
5. **Vì sao mật khẩu được giấu 2 lớp?** — Model mặc định không `SELECT` cột `matKhau`; nếu ai đó lỡ dùng `unscoped()` rồi trả thẳng ra JSON thì `toJSON()`
   vẫn bỏ cột này. Ca kiểm thử US-AD-01 AC1 kiểm mọi phần tử của danh sách tài khoản.
6. **Mã nhân viên sinh thế nào, sao không "lấp số trống" như bản cũ?** — `NV` + Id. Id do SQL Server cấp (IDENTITY) và không bao giờ cấp lại, nên
   NV007 mãi là một người — lịch sử chứng từ không bị nhầm sang người mới. Id chỉ biết sau `INSERT` nên ghi mã tạm rồi sửa, cả hai trong **một transaction**.
7. **Không xoá được tài khoản đã có chứng từ — kiểm bằng cách nào?** — Không đếm từng bảng: 9 khoá ngoại tới `NguoiDung` khiến SQL Server **tự từ chối**
   `DELETE`; backend bắt lỗi khoá ngoại và trả câu *"Tài khoản đã có chứng từ — hãy khoá thay vì xoá"*. Thêm bảng mới có khoá ngoại là tự được bảo vệ.
8. **Vì sao bỏ `normalizeEmail()` của bản gốc?** — Mặc định nó xoá dấu chấm trong địa chỉ Gmail (`ho.ten@gmail.com` → `hoten@gmail.com`), dễ
   gây lưu một đằng đăng nhập một nẻo. Bản đồ án chỉ cắt khoảng trắng và đổi chữ thường; collation `Vietnamese_CI_AS` cũng so sánh không phân biệt hoa thường.
9. **Vì sao chặn tự hạ vai trò / tự khoá / tự xoá?** — Nếu Quản trị cuối cùng làm vậy, không còn ai cấp lại quyền — hệ thống "mồ côi". Chặn cả ở
   backend lẫn giao diện (nút bị ẩn / ô vai trò bị khoá).
10. **Giới hạn 100 lần / 15 phút nằm ở đâu, vì sao test để file riêng?** — `express-rate-limit` đếm theo địa chỉ IP trong bộ nhớ tiến trình. `node --test`
    chạy mỗi file một tiến trình, nên ca AC4 (gửi 101 lần) để file riêng thì không làm các ca đăng nhập khác bị chặn lây.

## 5. Nội dung cho báo cáo
- [x] Bảng phân quyền theo vai trò (mục 2) · bảng AC → ca kiểm thử (mục 3) · giải thích JWT & bcrypt (mục 4)
- [ ] Sơ đồ tuần tự đăng nhập (client → API → DB → JWT) — có thể dựa trên UF1a, UF1b
- [ ] Ảnh chụp: màn hình đăng nhập, danh sách tài khoản, form sửa tài khoản, kết quả `npm test`

## 6. Vai trò Tổ trưởng (02/11/2026 — trả lời câu hỏi mở Q3, `schema.sql` v6)

> SV trả lời Q3: *tổ trưởng được lập phiếu đề nghị*; chốt thêm: tổ trưởng **không** báo tiến độ, menu chỉ có **Tiến độ tổ** và **Phiếu đề nghị**.
> Cả bộ kiểm thử **234/234** (17 ca mới), `test_schema.sql` **47/47**, đã thử trên trình duyệt (tài khoản tổ trưởng + quản trị).
> Đặc tả: `SRS.md` F1.3, F1.4, F1.6, F5.2, F5.6, **F6.4** (API mới) · story US-AD-01 AC5–AC6, **US-TT-01…03**.

**CSDL (S6):** `NguoiDung.vaiTro` thêm `TO_TRUONG`; cột `NguoiDung.toSanXuatId` → `ToSanXuat`; `CK_NguoiDung_toTruong` — tổ trưởng gắn đúng
một tổ, vai trò khác không gắn. `ToSanXuat` phải tạo **trước** `NguoiDung` (và xoá sau). Tài khoản demo `totruong@demo.local` (Tổ May bọc).

**Phân quyền:**

| Việc | Tổ trưởng | Ở đâu kiểm |
|---|---|---|
| Lập / sửa phiếu xuất NVL (cả xuất bù), trả lại hàng lỗi | ✓ — chỉ **tổ mình**, phiếu còn chờ duyệt | route `lap` + `phieuDeNghiController` (loại phiếu, tổ, phiếu liên kết) |
| Xem / theo dõi phiếu đề nghị | ✓ — chỉ tổ mình (danh sách tự lọc) | route `xem` + controller (`chanNgoaiTo`) |
| Tiến độ tổ (F6.4) | ✓ — luôn tổ của tài khoản, tham số tổ bị bỏ qua | `getTienDoTo` |
| Danh sách hàng hoá (chọn hàng cho phiếu) | ✓ — **không kèm giá vốn** | `hangHoaController` |
| Duyệt / từ chối / hoàn tất phiếu, báo tiến độ lệnh | ✗ 403 | route |
| Tồn kho, báo cáo, dashboard, BOM, đối tác, danh sách lệnh, kế hoạch, QC, phiếu kho, tài khoản | ✗ 403 | route (`vanPhong` / vai trò cụ thể) |

**AC → ca kiểm thử:** US-AD-01 AC5–AC6 → `mod1.xacThuc.test.js` · US-TT-01 AC1–AC6, US-TT-02 AC1–AC4 → `mod5.toTruong.test.js` ·
US-TT-03 AC1–AC5 → `mod6.tienDoTo.test.js` · "tổ trưởng 403 ở BOM / báo cáo / trang chủ" → `mod3.bom`, `mod6.baoCao`.
Kiểm chứng test bắt được lỗi: tạm bỏ dòng lọc danh sách phiếu theo tổ → US-TT-02 AC1 đỏ; cho tiến độ tổ nhận tham số của tổ trưởng → US-TT-03 AC3 đỏ.

### Giải thích để phản biện

1. **Vì sao không đủ nếu chỉ phân quyền theo vai trò?** Hai tổ trưởng có **cùng** vai trò nhưng khác tổ. `authorizeRoles` chỉ trả lời "vai trò này
   có được gọi API không"; câu "phiếu này có phải của tổ anh không" phải kiểm trên **dòng dữ liệu** — nên controller so `phieu.toSanXuatId` với
   `req.user.toSanXuatId`. Đây là phân quyền theo dữ liệu (row-level), khác phân quyền theo chức năng.
2. **Vì sao lấy tổ từ tài khoản, không từ trình duyệt?** Tham số trình duyệt gửi ai cũng sửa được (gọi thẳng API). `req.user` do `protect` đọc lại
   từ CSDL mỗi request — đổi tổ của tổ trưởng là có hiệu lực ngay, không phải đăng nhập lại.
3. **Gửi tổ khác thì sao không tự đổi về tổ mình cho tiện?** Âm thầm sửa dữ liệu người dùng gửi lên làm người dùng tưởng đã lập phiếu cho tổ khác.
   Báo 403 rõ ràng thì sai ở đâu biết ở đó. Riêng **không gửi** tổ thì mặc định tổ mình — giao diện khoá sẵn ô Bộ phận.
4. **`vanPhong` để làm gì?** Trước đây các API "mọi vai trò xem" chỉ có `protect` — đúng khi chỉ có 4 vai trò văn phòng. Thêm vai trò thứ 5 là nó
   **tự** được xem tồn kho, BOM, đối tác. Đổi sang danh sách vai trò tường minh: thêm vai trò mới thì mặc định **không** được gì (an toàn khi quên).
5. **Vì sao tổ trưởng không xem giá vốn?** Chỉ cần chọn hàng cho phiếu; giá vốn là thông tin quản trị. Ẩn ở API (không trả cột), không chỉ ẩn trên giao diện.
6. **"Hoàn thành trong tháng" lấy từ đâu khi bảng lệnh không có cột ngày hoàn thành?** Từ `updatedAt`: lệnh chỉ chuyển `HOAN_THANH` qua
   `lenh.update()` (Sequelize ghi `updatedAt`) và sau đó **không sửa được nữa** → `updatedAt` chính là thời điểm hoàn thành. Muốn chắc tuyệt đối
   thì thêm cột `ngayHoanThanh` (hướng phát triển).
7. **Lỗi gặp khi làm:** hai hook `before` cấp gốc trong một file test không chờ nhau → dữ liệu dựng trước khi đăng nhập xong ("token hỏng").
   Gộp thành một hook.
