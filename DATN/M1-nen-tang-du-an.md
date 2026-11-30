# M1 — Nền tảng dự án (bản SQL Server)

> **Trạng thái (26/10/2026): ✅ xong.** `npm test`: **19 đạt · 1 bỏ qua · 0 hỏng** (ca bỏ qua = đối chiếu model, tự chạy từ MOD-1) ·
> `test_schema.sql` 36/36 · backend chạy thật cổng 5002 trên `SmartFactory` bằng login `smartfactory_app`; giao diện cổng 5175 gọi đúng API 5002.
> Thuộc Bước 6, Khâu 4 — làm đúng quy trình trong `SYSTEM-PROMPT.md` mục 6; quyết định nền ở `SRS.md` Phần 0 (D1–D11).

## 1. Cấu trúc mã nguồn

```
backend/
  server.js              ← khởi động: kiểm tra kết nối SQL Server trước, được mới mở cổng 5002
  app.js                 ← ứng dụng Express (helmet, CORS, JSON 1 MB, /api/health, gắn route từng module)
  config/db.js           ← Sequelize + tedious, chọn CSDL chính / CSDL kiểm thử theo NODE_ENV
  models/index.js        ← sổ đăng ký model Sequelize (thêm theo từng module, bắt đầu MOD-1)
  middleware/
    errorMiddleware.js   ← xử lý lỗi tập trung: lỗi nghiệp vụ / lỗi CSDL → mã HTTP + câu tiếng Việt
    validateRequest.js   ← gom lỗi express-validator → 400 (dùng lại từ bản gốc)
  utils/
    loi.js               ← class LoiNghiepVu(status, message)
    sinhMa.js            ← mã chứng từ từ SEQUENCE qua dbo.sp_SinhMa
    logger.js            ← winston (dùng lại từ bản gốc)
  tests/                 ← node:test + supertest, chạy trên SmartFactory_Test
  _mongo/                ← code MongoDB gốc, CHỈ tham khảo — xoá dần khi chuyển xong từng module
frontend/                ← React 19 + Vite, cổng 5175, gọi API cổng 5002 (frontend/.env)
DATN/sql/
  chay-sql.ps1           ← chạy file .sql bằng đăng nhập Windows (thay sqlcmd)
  tao-login.ps1          ← tạo login SQL riêng cho backend + sinh mật khẩu vào backend/.env
  _chung.ps1             ← hàm dùng chung của 2 script trên
```

## 2. Kết nối SQL Server

| Biến (`backend/.env`) | Giá trị bản đồ án | Ghi chú |
|---|---|---|
| `PORT` | 5002 | 5001 là app thật của xưởng |
| `CORS_ORIGINS` | `http://localhost:5175` | Chỉ giao diện bản đồ án được gọi API |
| `DB_HOST`, `DB_PORT` | `localhost`, `1433` | SQL Express đã bật TCP/IP cổng tĩnh 1433 → không cần dịch vụ SQL Browser |
| `DB_NAME`, `DB_NAME_TEST` | `SmartFactory`, `SmartFactory_Test` | Kiểm thử luôn dùng CSDL `*_Test` |
| `DB_USER`, `DB_PASSWORD` | `smartfactory_app`, *sinh ngẫu nhiên* | Do `npm run db:login` tạo, không in ra màn hình |
| `DB_TIMEZONE` | `+07:00` | Xem mục 6, câu 3 |
| `JWT_SECRET` | *sinh ngẫu nhiên 48 byte* | Dùng từ MOD-1 |

**Quyền của login `smartfactory_app`** (quyền tối thiểu): `db_datareader` + `db_datawriter` + `GRANT EXECUTE` trên 2 CSDL.
Không có quyền tạo / sửa / xoá bảng, không phải `sysadmin`.

## 3. Công cụ CSDL (chạy trong thư mục `backend`)

| Lệnh | Việc |
|---|---|
| `npm run db:login` | Tạo `backend/.env` từ `.env.example` (nếu chưa có), sinh `DB_PASSWORD` + `JWT_SECRET`, tạo / đồng bộ login `smartfactory_app`, cấp quyền |
| `npm run db:test` | Xoá và tạo lại `SmartFactory_Test` từ `schema.sql` → `bom_mrp.sql` → `sample_data.sql`, cấp lại quyền cho login |
| `npm run db:kiemthu` | Chạy `test_schema.sql` trên CSDL kiểm thử — thoát mã 1 nếu còn ca chưa đạt (lúc làm M1: 36 ca; nay 47 — xem M8) |
| `npm test` | Tự chạy `db:test` rồi toàn bộ `tests/**/*.test.js` |
| `npm run dev` | Backend cổng 5002 (tự khởi động lại khi sửa code) |

## 4. Xử lý lỗi tập trung

Controller chỉ cần `throw` — Express 5 tự chuyển lỗi của hàm `async` tới `errorHandler`.

| Lỗi | HTTP | Thông báo |
|---|:-:|---|
| `LoiNghiepVu(status, message)` do code ném ra | theo `status` | nguyên văn — dùng cho mọi câu trong AC |
| JSON hỏng / thân request > 1 MB | 400 | *"Dữ liệu gửi lên không phải JSON hợp lệ"* / *"…vượt quá 1 MB"* |
| Trùng khoá duy nhất (SQL 2627 / 2601) | 400 | *"Dữ liệu bị trùng (UQ_…)"* |
| Vi phạm khoá ngoại (547) | 400 | *"Dữ liệu đang được tham chiếu hoặc tham chiếu tới bản ghi không tồn tại (FK_…)"* |
| Vi phạm CHECK (547) | 400 | câu dễ hiểu nếu có trong `THONG_BAO_RANG_BUOC`, không thì *"Dữ liệu vi phạm ràng buộc CK_…"* |
| `THROW 50001…` từ thủ tục của đồ án | 400 | câu tiếng Việt viết sẵn trong SQL |
| Mất kết nối CSDL | 503 | *"Không kết nối được cơ sở dữ liệu…"* |
| CORS từ nguồn lạ | 403 | |
| Còn lại | 500 | *"Lỗi máy chủ…"*; chi tiết kỹ thuật chỉ kèm khi không phải production, luôn ghi log |

## 5. Kiểm thử nền

| File | Ca | Nội dung |
|---|:-:|---|
| `tests/loi.test.js` | 6 | Ánh xạ lỗi → HTTP, không cần CSDL — **6/6 đạt** |
| `tests/nen.test.js` | 14 | Kết nối đúng CSDL + đúng login · ngày giờ không lệch 7 tiếng · tiếng Việt · DECIMAL 4 số lẻ · `sp_SinhMa` · trùng mã / tồn âm / khoá ngoại → 400 · `/api/health`, 404, JSON hỏng, CORS — **13 đạt** · model khớp schema — bỏ qua tới MOD-1 |
| `DATN/sql/test_schema.sql` | 36 | Ràng buộc + thuật toán ở CSDL — **36/36 đạt** qua `chay-sql.ps1` |

## 6. Giải thích để phản biện

1. **Vì sao không cho Sequelize tự tạo bảng (`sync`)?** — CSDL có CHECK nhiều điều kiện, chỉ mục lọc (mỗi sản phẩm một BOM đang dùng),
   hàm đệ quy, SEQUENCE, thủ tục… Sequelize không sinh được hết, còn `sync({ alter })` có thể sửa / xoá cột ngoài ý muốn.
   Cấu trúc do `schema.sql` quản lý và đã được kiểm thử 36/36; model chỉ **mô tả lại** bảng có sẵn, và `nen.test.js` đối chiếu model với
   `INFORMATION_SCHEMA` để phát hiện lệch.
2. **Vì sao một login SQL riêng?** — Driver `tedious` không đăng nhập được bằng tài khoản Windows đang chạy. Dùng `sa` hay tài khoản
   quản trị thì một lỗi SQL injection có thể xoá cả CSDL; login `smartfactory_app` chỉ đọc / ghi dữ liệu và gọi hàm — nguyên tắc quyền tối thiểu.
   Mật khẩu sinh ngẫu nhiên, nằm trong `.env` (không commit).
3. **Bẫy lệch 7 tiếng.** Cột `createdAt` mặc định `SYSDATETIME()` là **giờ địa phương** và kiểu `DATETIME2` không lưu múi giờ. Mặc định
   Sequelize ghi theo UTC, còn tedious đọc `DATETIME2` cũng coi là UTC → giờ do ứng dụng ghi và giờ CSDL tự điền lệch nhau 7 tiếng.
   Cách xử lý: `timezone: '+07:00'` khi ghi, `useUTC: false` khi đọc. Có ca kiểm thử riêng cho việc này.
4. **Vì sao tách `app.js` / `server.js`?** — Kiểm thử gọi thẳng `app` bằng supertest, không cần mở cổng mạng hay chạy server thật.
   `server.js` chỉ làm một việc: kiểm tra kết nối CSDL rồi mới mở cổng — CSDL hỏng thì báo rõ cách sửa và dừng, không chạy "nửa vời".
5. **Vì sao không xoá code MongoDB mà để ở `_mongo/`?** — Chuyển từng module; khi làm module nào cần xem bản đang chạy xử lý nghiệp vụ
   ra sao. Để riêng một thư mục thì code mới nằm đúng chỗ chuẩn và không lẫn với code cũ. Module nào chuyển xong thì xoá phần đó.
6. **Vì sao kiểm thử chạy trên CSDL riêng và tạo lại mỗi lần?** — Kiểm thử có ghi / xoá dữ liệu; tạo lại từ script mỗi lần thì lần nào
   cũng bắt đầu từ cùng một dữ liệu → kết quả lặp lại được. `config/db.js` chặn cứng nếu lỡ cấu hình kiểm thử trỏ vào CSDL không mang đuôi `_Test`.
7. **Đã có CHECK ở CSDL, sao backend vẫn kiểm?** — CHECK là lớp chặn **cuối**: dữ liệu sai không bao giờ vào được CSDL kể cả khi backend
   có lỗi (chỉ số K5). Nhưng thông báo của CSDL là tiếng Anh kỹ thuật, nên backend kiểm trước để trả đúng câu trong AC; middleware lỗi chỉ là lưới an toàn.
8. **Vì sao không dùng `sqlcmd`?** — Máy dev mất ODBC Driver 17 nên `sqlcmd` bản 17 không chạy. Thay vì bắt cài lại phần mềm hệ thống, công cụ
   `chay-sql.ps1` dùng thư viện `System.Data.SqlClient` có sẵn trong Windows, làm đúng những việc cần của sqlcmd (tách khối `GO`, dừng ở lỗi đầu tiên,
   báo số dòng) và thêm kiểm tra kết quả 36/36.
9. **Vì sao sinh mã bằng SEQUENCE?** — Bản MongoDB sinh mã bằng "đếm số bản ghi + 1": xoá một phiếu rồi tạo mới là trùng mã; hai người tạo cùng lúc
   cũng có thể trùng. SEQUENCE do SQL Server cấp, không bao giờ cấp lại một số đã cấp (kể cả khi giao dịch bị huỷ) → không trùng.

## 7. Nội dung cho báo cáo
- [x] Sơ đồ cấu trúc thư mục (mục 1)
- [x] Cách kết nối & cấu hình CSDL (mục 2–3)
- [x] Xử lý lỗi tập trung (mục 4)
- [ ] Ảnh chụp kết quả `npm test` (đã chạy được — chụp lại khi viết báo cáo)
- [ ] Danh sách model + quan hệ — bổ sung dần từ MOD-1
