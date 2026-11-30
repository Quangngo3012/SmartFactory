# M8 — Kiểm thử, hoàn thiện & triển khai

> **Trạng thái (04/11/2026): đã đo xong 7/7 chỉ số B1 (K1–K7).** Kiểm thử API **353/353** · AC **155/155** *(cập nhật 16/11 — mục 9)* · ràng buộc CSDL **52/52** ·
> phân quyền 69 route × 5 vai trò không lệch ma trận M0 · hiệu năng 22/22 thao tác dưới ngưỡng trên dữ liệu cỡ thật ·
> hướng dẫn cài đặt đã chạy lại từng bước · `npm audit fix` đã chạy và kiểm lại (mục 2.2) ·
> rà 4 luồng B4 trên giao diện: **46 ảnh chụp tự động**, tìm và sửa **4 lỗi giao diện** mà test API không bắt được (mục 4) ·
> **bổ sung sửa / xoá chứng từ** theo yêu cầu SV (04/11, schema v7 — mục 7).
>
> *Số đo lần đầu (03/11) là 302 ca · 124 AC · 47 ca CSDL · 62 route; tăng do phần bổ sung mục 7.*
>
> Kết quả chi tiết **sinh tự động** từ lần chạy thật, không gõ tay:
> [`M8-bang-ca-kiem-thu.md`](M8-bang-ca-kiem-thu.md) (từng AC / từng ca) · [`M8-do-hieu-nang.md`](M8-do-hieu-nang.md) (K6) ·
> hướng dẫn cài đặt: [`HUONG-DAN-CAI-DAT.md`](HUONG-DAN-CAI-DAT.md).

## Mục tiêu module
Đảm bảo hệ thống chạy đúng, ổn định, an toàn, và hội đồng dựng lại được trên máy khác.

## 1. Kiểm thử

### 1.1. Các lớp kiểm thử

| Lớp | Công cụ / file | Số ca | Kiểm cái gì |
|---|---|---:|---|
| Ràng buộc CSDL + thuật toán | `DATN/sql/test_schema.sql` (`npm run db:kiemthu`) | 52 | Gọi **thẳng SQL**, bỏ qua backend: CHECK, FK, UNIQUE, thẻ kho liên hoàn, bóc tách, sinh mã |
| Kiểm thử chấp nhận | `backend/tests/mod*.test.js` (`node:test` + `supertest`, CSDL thật `SmartFactory_Test`) | 140 AC | Mỗi AC Given–When–Then của B3 có ít nhất một ca mang đúng mã AC trong tên |
| Chức năng chi tiết + nền | cùng các file trên, `nen.test.js`, `loi.test.js` | ~120 | Từng chức năng F*x.y* của B5, ánh xạ lỗi, model khớp bảng, toàn vẹn kho (K4) |
| Ma trận phân quyền | `tests/k7.maTranPhanQuyen.test.js` *(mới — M8)* | 68 | **Mọi** route × 5 vai trò, so với bảng M0 mục 4.1 (mục 1.4) |
| Bảo mật | `tests/baoMat.test.js` *(mới — M8)* | 4 | Chèn SQL, token giả, tiêu đề HTTP (mục 2.1) |
| Hiệu năng | `tests/hieuNang/doHieuNang.js` (`npm run test:hieunang`) *(mới — M8)* | 22 thao tác | Dữ liệu cỡ thật của xưởng trên CSDL riêng (mục 1.5) |
| Giao diện | trình duyệt, theo 4 luồng B4 | — | Mục 4 |

Toàn bộ ca API chạy **tuần tự trên một CSDL SQL Server thật** tạo mới từ `schema.sql` mỗi lần `npm test` (khoảng 20 giây) —
không dùng CSDL giả lập trong bộ nhớ, vì phần lớn quy tắc nghiệp vụ nằm ở ràng buộc và hàm SQL.

### 1.2. Kết quả theo chỉ số B1

| # | Chỉ số | Mục tiêu (B1) | Kết quả | Bằng chứng |
|---|---|---|---|---|
| K1 | Chức năng | 28 story / 140 AC đạt | ✅ **140/140 AC** — 28/28 story | `M8-bang-ca-kiem-thu.md` mục 1–2 |
| K2 | Đúng số liệu bóc tách | Khớp 100 % tính tay (BOM 3 cấp, vật tư dùng chung) | ✅ US-QD-02 AC1–AC3 + ca CSDL 22, 25, 26 (KH2 phải mua thêm đúng 88 kg keo) | mục 2 (US-QD-02) và mục 4 |
| K3 | Đúng giá vốn | Lệch 0 đ; xuất hết tồn → giá trị tồn = 0 | ✅ US-TK-01, TK-02 + 5 ca đơn vị `tinhGiaVon()` | mục 2 (US-TK-01, 02), mục 3 |
| K4 | Toàn vẹn kho | Tồn kho = tồn sau ở dòng thẻ kho cuối; không mã nào âm | ✅ 0 mã lệch trên CSDL kiểm thử **và** trên CSDL hiệu năng (490 mã, ~2.400 dòng thẻ kho sinh qua API) | mục 3 (K4) · `M8-do-hieu-nang.md` |
| K5 | Ràng buộc CSDL | Dữ liệu sai bị CSDL chặn kể cả khi bỏ qua backend | ✅ **52/52** | `M8-bang-ca-kiem-thu.md` mục 4 |
| K6 | Hiệu năng | Bóc tách 1 kế hoạch < 3 s; mở danh sách 1.000 phiếu < 2 s | ✅ bóc tách p95 **42 ms**; danh sách p95 **8 ms** (đo lại 04/11 trên bản v7; dao động theo tải máy — mục 1.5) | `M8-do-hieu-nang.md` |
| K7 | Bảo mật | 0 chức năng gọi được bằng vai trò sai | ✅ **0** — 66 route cần đăng nhập × 5 vai trò = 330 lượt gọi đúng ma trận; cả 66 route chưa đăng nhập → 401 (2 route công khai: đăng nhập, `/api/health`) | mục 1.4 |

### 1.3. Bảng ca kiểm thử sinh tự động

`npm run test:baocao` (trong `backend`) làm ba việc rồi ghi ra `M8-bang-ca-kiem-thu.md`:

1. Tạo lại CSDL kiểm thử, chạy toàn bộ ca API với **reporter riêng** `tests/helpers/baoCaoJson.js` → `kiem-thu/ket-qua-api.json`
   (mỗi ca: đường dẫn `describe › it`, đạt / hỏng, thời gian, lỗi).
2. Chạy `test_schema.sql` bằng `chay-sql.ps1 -XuatJson` → `kiem-thu/ket-qua-csdl.json`.
3. `kiem-thu/bang-ca-kiem-thu.mjs` đọc **B3** (140 AC Given–When–Then), ghép với kết quả theo mã AC trong tên ca, sinh bảng:
   *AC · loại · dữ liệu vào (Given + When) · kết quả mong đợi (Then) · ca kiểm thử · thực tế* — đúng mẫu bảng ca kiểm thử của báo cáo.

AC nào chưa có ca → hiện "⚠️ Chưa có ca"; ca ghi mã AC không có trong B3 → cảnh báo. Sửa B3 hay thêm ca chỉ cần chạy lại lệnh.

### 1.4. Ma trận phân quyền tự động (K7)

Trước M8, phân quyền được kiểm theo từng module (mỗi file vài route). M8 kiểm **toàn bộ** một lần, với hai điểm thiết kế:

- **Bảng M0 mục 4.1 chính là dữ liệu kiểm thử.** Test đọc thẳng bảng Markdown (mỗi dòng một mã `P01…P27`, cột ✓ theo 5 vai trò),
  gắn từng route vào một mã, rồi gọi route bằng cả 5 vai trò: không có ✓ → phải **403**; có ✓ → không được 401 / 403 / 5xx.
- **Danh sách route lấy từ chính app** (route khai báo trên `app` + `app.use('/api/…', router)` trong `app.js` + stack của từng router), không gõ tay.
  Thêm route mà quên gắn mã, gắn mã cho route không tồn tại, hay dòng M0 không có route nào (trừ dòng ghi *chưa làm*) → **đỏ**.

Ca phân quyền **không ghi dữ liệu**: id = 999999 (không có) + thân rỗng / sai → vai trò được phép dừng ở 400 / 404; test còn
khẳng định mọi request không phải GET của vai trò được phép đều trả 4xx.

**Phát hiện khi làm:** bảng M0 cũ (17 dòng) thiếu 9 nhóm chức năng có thật (đổi mật khẩu, xem kho / tổ / công ty, xem kế hoạch,
xem chi tiết lệnh, xoá lệnh, xem phiếu kho, xoá đối tác…) và có dòng "import BOM" không còn route → bổ sung thành 26 dòng có mã.
Chú thích đầu 3 file route vẫn ghi "xem: mọi vai trò" (đúng trước v6) → sửa thành "4 vai trò văn phòng". Backend **không** lệch quyền ở route nào.

### 1.5. Hiệu năng (K6)

`npm run test:hieunang` tạo CSDL riêng `SmartFactory_HieuNang_Test`, **sinh dữ liệu cỡ thật của xưởng qua chính API** (830 mã hàng,
BOM 3 cấp 234 định mức, ~1.000 phiếu nhập – xuất trải 12 tháng, 1.000 phiếu đề nghị, 21 kế hoạch đang mở) rồi đo 22 thao tác,
mỗi thao tác 1 lần khởi động + 20 lần đo, so ngưỡng với **p95**. Kết quả: [`M8-do-hieu-nang.md`](M8-do-hieu-nang.md).

- Bóc tách nặng nhất (80 thành phẩm cùng lúc, nổ tới NVL gốc, trừ cam kết 20 kế hoạch) vẫn ≈ 0,1–0,2 s: thuật toán là CTE đệ quy
  **trong SQL Server** (`bom_mrp.sql`), một lần gọi, không vòng lặp gọi CSDL từ Node.
- Danh sách phân trang 10–20 ms bất kể 1.000 phiếu: chỉ lấy 20 dòng + một câu đếm.
- Chậm nhất là *lưu kế hoạch* (trung vị 0,1–0,3 s — bóc tách cả hai cấp rồi ghi nhu cầu trong một transaction).

**Số đo dao động theo tải của máy — đã đo đối chứng.** Sau `npm audit fix` (mục 2.2) số đo chậm hơn buổi sáng khoảng gấp đôi.
Để biết do gói mới hay do máy, cài lại *đúng bộ gói cũ* (`package-lock.json` của commit trước) và đo ngay trong cùng điều kiện:

| Lần đo (03/11) | Bộ gói | Sinh dữ liệu | Lưu 1 phiếu kho (TB) | Bóc tách 1 KH — p95 | Danh sách 1.000 phiếu — p95 | Lưu kế hoạch — p95 |
|---|---|---|---|---|---|---|
| Sáng, máy rảnh | cũ | 77 s | 24 ms | 44 ms | 10 ms | 131 ms |
| Chiều, lần 1 | mới | 145 s | 59 ms | 65 ms | 13 ms | 195 ms |
| Chiều, lần 2 | mới | 161 s | 60 ms | 65 ms | 15 ms | 505 ms |
| Chiều, đối chứng | **cũ** | 153 s | 65 ms | 51 ms | 13 ms | 859 ms |
| 04/11, bản v7 *(số đang ở `M8-do-hieu-nang.md`)* | mới | 75 s | 24 ms | 42 ms | 8 ms | 158 ms |

Lần đo 04/11 chạy sau khi danh sách phiếu kho kèm thêm phiếu gốc / phiếu đảo (2 phép nối tự trỏ, mục 7) — máy rảnh lại nên số về
ngang buổi sáng 03/11: hai phép nối mới không làm chậm danh sách.

Bộ gói cũ chạy buổi chiều cũng chậm như bộ mới → chênh lệch do **máy đang bận** (diệt virus quét lại `node_modules` vừa đổi,
các ứng dụng khác chạy song song, SQL Server cùng máy), không do nâng gói. Ngay cả lần chậm nhất, thao tác sát ngưỡng nhất
(lưu kế hoạch, 859 ms) vẫn nhanh hơn ngưỡng 3 s khoảng 3,5 lần; hai số K6 nhanh hơn ngưỡng hơn 40 lần.

Giới hạn của phép đo: một người dùng, CSDL cùng máy, đo trọn request HTTP nhưng chưa tính thời gian trình duyệt vẽ bảng;
chưa đo tải đồng thời (xưởng có khoảng 5–10 người dùng, khác xa ngưỡng gây nghẽn của SQL Server).

**Phát hiện khi đo — độ ổn định khi chạy lâu.** Bản đầu của script gọi API bằng `supertest` như các file kiểm thử (khách và máy chủ
**chung một tiến trình** node). Qua vài nghìn request liên tiếp, tiến trình thỉnh thoảng **sập ở tầng native** (mã `0xC0000409`,
không kịp in lỗi), mỗi lần ở một chỗ khác nhau. Để biết lỗi ở phía nào, chạy backend `node server.js` ở **tiến trình riêng** rồi bắn
8.000 request liên tục từ tiến trình khác → backend **không sập**. Script đo vì vậy chuyển sang đúng cách hệ thống chạy thật:
tự khởi động backend riêng (cổng 5099), đo bằng `fetch` qua HTTP thật; mỗi lần đo backend xử lý thêm khoảng 3.500 request đọc / ghi
và vẫn chạy ổn. Lúc đó cho rằng bộ `npm test` không bị ảnh hưởng (mỗi file chỉ vài trăm request) — **sai**: ngày 04/11 bộ kiểm thử cũng
dính một lần. Đã tìm ra nguyên nhân thật và sửa tận gốc — xem mục 7.1.

### 1.6. Bộ kiểm thử có bắt được lỗi thật không? (kiểm thử đột biến)

Đạt 100 % chưa chứng minh được ca kiểm thử *có răng*. Vì vậy cố ý cài lỗi vào mã rồi chạy lại — ca phải đỏ đúng chỗ, xong trả mã về:

| Lỗi cài vào | Ca đỏ | Khi nào |
|---|---|---|
| Bỏ lọc "tổ mình" ở danh sách phiếu đề nghị | US-TT-02 AC1 | Q3 (M2 mục 6) |
| Cho tổ trưởng gửi `?toSanXuatId=` tổ khác ở tiến độ tổ | US-TT-03 AC3 | Q3 |
| Thêm `QA_QC` vào quyền xem phiếu kho + thêm 1 route không khai quyền | 3 ca K7 (đúng 2 route bị nới + ca "quên khai quyền") | M8 |
| Ghép thẳng từ khoá vào câu SQL ở trang tồn kho | ca chèn SQL của `baoMat.test.js` | M8 |

## 2. Hoàn thiện

### 2.1. Rà soát bảo mật

| Nguy cơ | Biện pháp | Ca kiểm thử |
|---|---|---|
| Chèn SQL (SQL Injection) | Mọi giá trị người dùng đi qua **tham số** (`:ten` của Sequelize; danh sách thành phẩm gửi một chuỗi JSON rồi `OPENJSON` trong SQL). Các đoạn SQL ghép động chỉ ghép **hằng số trong mã** (đã soát toàn bộ `controllers`, `services`) | `baoMat.test.js`: 3 chuỗi tấn công × 5 API tìm kiếm → 0 dòng, số bảng / dòng không đổi |
| Ký tự đặc biệt của `LIKE` | `mauLike()` thoát `%`, `_`, `[` | `mod2.hangHoa` |
| Vượt quyền | `protect` + `authorizeRoles` / `vanPhong` ở **mọi** route; phạm vi tổ trưởng kiểm theo dòng dữ liệu | K7 (64 ca) + US-TT-01…03 |
| Giả / sửa token | JWT ký HS256 bằng `JWT_SECRET` ngẫu nhiên 48 byte; mỗi request đọc lại tài khoản (khoá là mất quyền ngay) | khoá khác, `alg: none`, người không tồn tại → 401 |
| Dò mật khẩu | 100 lần / 15 phút / IP ở `/login`; cùng một câu báo cho sai email và sai mật khẩu; bcrypt salt 10 | US-CH-01 AC2, AC4 |
| Lộ thông tin | `NODE_ENV=production` ẩn lỗi gốc; không bao giờ trả cột `matKhau` | `loi.test.js`, US-AD-01 |
| Gọi API từ trang lạ (CORS) | Chỉ nhận nguồn trong `CORS_ORIGINS` | `nen.test.js` |
| Tiêu đề HTTP | Helmet: `nosniff`, chặn nhúng khung, Content-Security-Policy, ẩn `X-Powered-By` | `baoMat.test.js` |
| Thân request quá lớn | `express.json({ limit: '1mb' })` | `loi.test.js` |
| Chèn mã vào giao diện (XSS) | React tự thoát chuỗi; không có `dangerouslySetInnerHTML`; logo chỉ nhận `http(s)` / ảnh base64 | F2.4 (`mod2.danhMuc`) |
| Bí mật cấu hình | `.env` không lên Git (chỉ `.env.example`); mật khẩu CSDL + `JWT_SECRET` sinh ngẫu nhiên; login `smartfactory_app` chỉ đọc / ghi / EXECUTE | `git ls-files` chỉ có 2 file `.env.example` |
| Kiểm thử phá CSDL thật | `config/db.js` từ chối CSDL không kết thúc bằng `_Test` khi chạy kiểm thử | `nen.test.js` |

### 2.2. Thư viện phụ thuộc (`npm audit`, 03/11/2026)

Đánh giá từng lỗ hổng *trước khi nâng* — để biết cái nào thật sự chạm tới hệ thống:

| Gói | Mức | Thuộc | Áp dụng cho hệ thống? |
|---|---|---|---|
| `proxy-addr` (qua Express) | critical | backend | **Không** — chỉ khi bật `trust proxy` với dải mạng; app không bật |
| `@azure/msal-node` (qua `tedious`) | high | backend | **Không** — chỉ dùng khi đăng nhập CSDL bằng Azure AD; app dùng login SQL |
| `body-parser` (qua Express) | high | backend | Có, mức thấp — DoS bằng thân request nén; ứng dụng chạy trong mạng nội bộ xưởng |
| `qs` | moderate | backend | Gần như không — Express 5 đọc query bằng bộ "simple", app không dùng `urlencoded` |
| `morgan` | moderate | backend | Không ở bản chạy thật — chỉ bật khi `NODE_ENV=development` |
| `uuid` (qua Sequelize) | moderate | backend | **Không** — lỗi chỉ xảy ra khi truyền tham số `buf`, Sequelize không dùng |
| `react-router` | high | frontend | Phần lớn thuộc chế độ SSR / RSC — app là SPA khai báo; điều hướng chỉ tới đường dẫn nội bộ |
| `vite`, `eslint`, `postcss`, `babel`… (16 gói) | low – high | frontend | **Chỉ máy lập trình** — không có trong bản build gửi tới trình duyệt |

**Đã chạy `npm audit fix` (không `--force`, 03/11/2026)** — chỉ đổi `package-lock.json`, `package.json` giữ nguyên:

| | Trước | Sau | Gói đã nâng |
|---|---|---|---|
| backend | 9 (1 critical · 4 high · 4 moderate) | **2 moderate** | `proxy-addr` 2.0.8, `body-parser` 2.4.0, `qs` 6.17.1, `morgan` 1.12.1, `@azure/msal-node` 7.1.2, `form-data` 4.0.6 (qua `supertest`, chỉ kiểm thử) |
| frontend | 17 (2 low · 7 moderate · 8 high) | **6 moderate** | `vite` 8.3.5, `react-router(-dom)` 7.18.5, `postcss` 8.5.32, `nanoid` 3.3.20, `zod` 4.6.7… |

Còn lại, đều có lý do không nâng:
- backend — `uuid` (+ `sequelize` phụ thuộc nó): bản vá duy nhất npm đề nghị là *hạ* Sequelize 6 → 3.x (`--force`) — vô lý.
  Lỗi chỉ xảy ra khi gọi `uuid.v4(options, buf)`; Sequelize chỉ gọi `v4()` không đối số (đặt tên kết nối / giao dịch), app tự sinh mã bằng `crypto.randomUUID`.
- frontend — `minimatch` qua `eslint` (5 gói còn lại là chuỗi phụ thuộc của nó): npm báo *chưa có bản vá*. Chỉ chạy khi lint trên máy lập trình.

Sau khi nâng đã chạy lại: `npm run test:baocao` → API **302/302** · AC **124/124** · CSDL **47/47**; `npm run build` thành công;
lint vẫn 73 lỗi (không phát sinh mới); `npm run test:hieunang` đo lại — số ở [`M8-do-hieu-nang.md`](M8-do-hieu-nang.md) là của bản đã nâng
(chậm hơn buổi sáng do tải máy, đã đo đối chứng với bộ gói cũ — mục 1.5).

### 2.3. Chất lượng mã giao diện (ESLint)

Bản gốc của xưởng chưa từng chạy lint. Trước M8: **91 lỗi, 15 cảnh báo** — sửa 18 lỗi có thể ảnh hưởng người dùng, còn **73**:

| Đã sửa | Vì sao |
|---|---|
| 13 × `static-components` — `SettingsPage` tạo component `StatCard`, `Row` **trong lúc render** | React dựng lại từ đầu mỗi lần vẽ (mất trạng thái nếu có ô nhập) → đưa ra cấp module |
| 4 × `no-empty` — khối `catch {}` rỗng ở phiếu đề nghị / QC | Lỗi tải danh mục hàng hoá / tổ / kho bị nuốt → ô chọn trống không rõ lý do. Nay báo lỗi; 3 chỗ nguồn phụ ghi rõ vì sao bỏ qua |
| 1 × `no-irregular-whitespace` — `docCSV.js` | Ký tự BOM viết thẳng trong regex (vô hình khi đọc mã) → viết `﻿` |

Còn lại (không gây lỗi chạy, thừa hưởng từ bản gốc): 45 biến / import không dùng, 20 `immutability` (hàm được `useEffect` gọi
khai báo *sau* `useEffect` — chạy đúng vì effect chạy sau khi render xong), 7 `set-state-in-effect`, 15 cảnh báo phụ thuộc `useEffect`
(cố ý "chỉ tải một lần"). Build (`npm run build`) thành công; gói JS 599 KB (150 KB nén).

### 2.4. Các chỗ khác sửa trong M8

- `test_schema.sql`: chi tiết lỗi cắt ở 90 ký tự làm mất tên ràng buộc (vd chỉ mục `UX_BOM_…`) → 200 ký tự.
- Số liệu cũ trong tài liệu: B1 K1 (23 story / 107 AC → 26 / 124), B5 (23 story / 32 chức năng → 26 / 33), phần mở đầu SRS,
  M1 và `DATABASE.md` (36/36 → 47/47).

### 2.5. Hạn chế còn lại (trình bày thẳng với hội đồng)

| Hạn chế | Lý do / hướng xử lý |
|---|---|
| JWT sống 30 ngày, không thu hồi được | Theo bản gốc (SRS D10). Khoá tài khoản vẫn có hiệu lực ngay vì mỗi request đọc lại tài khoản |
| Chưa giới hạn tần suất cho mọi route (chỉ `/login`) | Mạng nội bộ, người dùng đã đăng nhập; thêm `express-rate-limit` chung nếu đưa ra Internet |
| Chưa có HTTPS | Chạy trong LAN xưởng; ra Internet thì đặt sau reverse proxy có chứng chỉ |
| Chưa sao lưu tự động | SQL Server Express không có SQL Agent → dùng Task Scheduler gọi `BACKUP DATABASE` |
| Tab *Tổng hợp vật tư* (P15) | Mở rộng ngoài phạm vi (SRS 0.4), tab đang ẩn |
| Chưa đo tải đồng thời | Xem mục 1.5 |

## 3. Triển khai

Hướng dẫn từng bước cho hội đồng: [`HUONG-DAN-CAI-DAT.md`](HUONG-DAN-CAI-DAT.md) (yêu cầu máy, bật TCP 1433 + đăng nhập hỗn hợp,
cài thư viện, tạo CSDL, kiểm thử, chạy, tài khoản demo, 8 sự cố thường gặp). README ở thư mục gốc dẫn tới hướng dẫn này.

| Lệnh (trong `backend`) | Việc |
|---|---|
| `npm run db:login` | Tạo `.env` + login SQL `smartfactory_app` (chạy lại không đổi mật khẩu — đã kiểm: mã băm `.env` trước / sau như nhau) |
| `npm run db:demo` *(mới)* | Xoá và tạo lại CSDL chính `SmartFactory` với dữ liệu mẫu — cài lần đầu hoặc đưa dữ liệu demo về ban đầu |
| `npm run db:demo:that` *(04/11)* | Như `db:demo` nhưng nạp **danh mục, BOM, tồn kho thật** của xưởng thay dữ liệu mẫu — chỉ chạy được trên máy có snapshot (mục 8) |
| `npm test` · `npm run db:kiemthu` | Toàn bộ ca API · ràng buộc CSDL |
| `npm run test:baocao` *(mới)* | Như `npm test` + sinh `M8-bang-ca-kiem-thu.md` |
| `npm run test:hieunang` *(mới)* | Sinh dữ liệu cỡ thật + đo → `M8-do-hieu-nang.md` |
| `npm run chup:anh` *(mới)* | Đi lại 4 luồng B4 + phần sửa / xoá trên Edge headless, CSDL riêng → 46 ảnh `anh-giao-dien/` + `README.md` |

Frontend: `npm run build` → `npm run preview` phục vụ bản build ở cổng 5175 (thêm `preview` vào `vite.config.js` cho khớp CORS).

**Kiểm chứng repo đủ file (03/11):** `git clone` sang thư mục trống → `npm install` (backend, frontend) → `npm test` **302/302** →
`npm run db:kiemthu` **47/47** → `npm run build` thành công. Chỉ chép thêm `backend/.env` vì máy đã có login `smartfactory_app`
(máy mới thì chạy `npm run db:login` như hướng dẫn mục 4). Các trang sửa ở M8 (Cài đặt → Thông tin hệ thống, Phiếu đề nghị, QC)
đã mở lại trên trình duyệt: hiển thị đúng, không có lỗi console.

## 4. Rà soát giao diện theo luồng B4 + ảnh chụp

**46 ảnh, chụp tự động** — [`anh-giao-dien/README.md`](anh-giao-dien/README.md) (ảnh + chú thích theo từng luồng). Chạy lại: `npm run chup:anh`.

`DATN/kiem-thu/chup-giao-dien.mjs` dựng môi trường **riêng** (CSDL `SmartFactory_Anh_Test` tạo lại từ dữ liệu mẫu, backend :5098,
frontend :5176 — không đụng CSDL demo), mở **Edge có sẵn trên Windows ở chế độ headless** và điều khiển qua Chrome DevTools Protocol
bằng WebSocket có sẵn của Node — không cài thêm gói, ảnh luôn đúng 1600×900 dù cửa sổ nào đang mở. Kịch bản
(`chup-giao-dien.kichban.mjs`) thao tác **như người dùng**: bấm theo chữ trên nút, nhập vào ô theo nhãn, chọn theo chữ trong ô chọn —
nên đổi giao diện mà nhãn sai là kịch bản dừng và báo chỗ hỏng (kèm ảnh lúc hỏng). Phiếu in A4 chụp đúng phần tử xem trước bản in.
Lần chạy cuối: **0 lỗi console**.

| Luồng | Ảnh | Điều kiểm được trên giao diện |
|---|---|---|
| UF1a Đăng nhập | 01–07 | Sai mật khẩu báo câu chung (không lộ email có tồn tại); menu đúng ma trận M0 cho cả 5 vai trò — tổ trưởng chỉ 2 mục |
| UF1b Phiên làm việc | 08–09 | Đổi mật khẩu; Quản trị khoá QC đang mở trang → thao tác kế tiếp tự về trang đăng nhập, đăng nhập lại bị từ chối |
| UF2 Kế hoạch + bóc tách | 10–14 | Bóc tách 60 lưng ghế 135 khớp tính tay: keo cần 180 kg, kế hoạch mẫu đã giữ 408 kg (100 phôi × 4 kg × 1,02 hao hụt), tồn 500 → khả dụng 92, **mua thêm 88**; chế độ cấp 1 chỉ ra phôi; lưu → Chờ duyệt → Quản trị duyệt |
| UF3 Nghiệm thu QC | 15–20 | Phát lệnh lấy nguyên sản phẩm của kế hoạch; làm đủ 60 → **Chờ QC** (không tự Hoàn thành); QC đạt 58 · huỷ 2 (form tự bù ô "đạt") → lệnh **tự Hoàn thành**, kế hoạch theo đó Hoàn thành (trang chủ ảnh 36) |
| Bổ sung | 21–37 | Tài khoản + form sửa · hàng hoá · BOM 3 cấp mở rộng · thông tin hệ thống · thủ kho quản lý đối tác · phiếu đề nghị: tổ trưởng lập → thủ kho duyệt → hoàn tất sinh `PX-0001` trị giá 1.461.000 đ (= 48 × 21.000 + 420 × 150 + 60 × 6.500) · bản in A4 · tồn kho · thẻ kho Mouse 8ly 100 → −48 → 52 · báo cáo NXT · trang chủ · tiến độ tổ |
| Sửa / xoá chứng từ *(04/11 — mục 7)* | 38–46 | QC lưu nháp → sửa → kết luận (hết nút Xoá) · người lập xoá phiếu đề nghị chờ duyệt · sửa hạn + số lượng lệnh chưa thực hiện · Quản trị huỷ phiếu nhập sai giá → danh sách *Đã huỷ → PX-…* / *Đảo của PN-…*, thẻ kho simili 150 → 170 → 150 |

**Lỗi giao diện phát hiện khi rà — đều thừa hưởng từ bản gốc, đã sửa** (test API không thể bắt được vì backend vẫn đúng):

| # | Lỗi | Ảnh hưởng | Sửa |
|---|---|---|---|
| 1 | Lớp `.btn` không đặt màu nền | Nút chỉ có lớp `btn` hiện thành **nút xám mặc định của trình duyệt**: Đăng nhập, Tạo tài khoản, Lưu thay đổi, Thêm mới hàng hoá… | `index.css`: nền tối mặc định cho `.btn`; 4 nút hành động chính thêm `btn-primary` |
| 2 | `.btn-ghost` chỉ khai báo trong `<style>` riêng của 4 trang | Trang Sản xuất dùng mà không khai báo → tab và nút lọc lệnh cũng xám | Khai báo chung trong `index.css` |
| 3 | `.input-field` **không được khai báo ở đâu** (21 chỗ) | Form thêm / sửa hàng hoá, form BOM, ô tra thẻ kho: ô nhập trắng viền đen lạc tông | `index.css`: dùng chung style với `.form-input` |
| 4 | Menu *Danh Mục* hiện cho Thủ kho nhưng route `/catalog` chỉ cho Quản trị | Thủ kho bấm vào ra **trang 403**, trong khi M0 4.1 P08 cho thủ kho thêm / sửa đối tác (backend đã cho) | `App.jsx` mở route cho Thủ kho; `CatalogPage` ẩn tab Tổ (P06) và nút xoá đối tác (P09) với Thủ kho — backend vẫn chặn hai việc đó (K7) |

Lỗi 4 cho thấy giới hạn của K7: test đọc ma trận M0 nhưng chỉ đối chiếu **backend**; định tuyến frontend khai báo riêng ở `App.jsx` /
`Sidebar.jsx` nên lệch được mà không ca nào đỏ. Hướng làm tiếp: sinh danh sách vai trò của menu và route frontend từ cùng bảng M0.

## 5. Giải thích để phản biện

1. **Vì sao bảng ca kiểm thử sinh tự động mà không lập bằng Excel?** — Bảng gõ tay dễ lệch với mã: sửa một AC hay một ca là
   bảng sai mà không ai biết. Ở đây cột "thực tế" là kết quả của lần chạy thật, cột "mong đợi" lấy nguyên văn từ B3 — chạy lại một lệnh là đồng bộ.
2. **100 % đạt có nghĩa là không còn lỗi?** — Không. Nó chỉ nói các tình huống đã đặc tả đều chạy đúng. Để chứng minh ca kiểm thử
   thật sự bắt được lỗi, đã cài lỗi có chủ đích (mục 1.6) — mỗi lần đều có ca đỏ đúng chỗ.
3. **Vì sao lấy bảng phân quyền trong tài liệu làm dữ liệu kiểm thử?** — Để tài liệu và mã không thể lệch nhau. Nếu chính bảng M0
   sai nghiệp vụ thì test vẫn xanh — nên bảng M0 được duyệt cùng B3 / B5, và mỗi lần sửa quyền phải sửa cả hai nơi (test buộc điều đó).
4. **Đo trên cùng máy có phản ánh người dùng thật?** — Backend chạy tiến trình riêng như bản triển khai, script gọi qua HTTP,
   đo trọn request (Express + Sequelize + SQL Server) nên phản ánh
   phần máy chủ; chưa gồm mạng LAN (vài ms) và trình duyệt vẽ bảng 20 dòng. Ngưỡng B1 là giây, kết quả là hàng chục mili-giây — còn dư rất xa.
5. **Vì sao so ngưỡng với p95 chứ không phải trung bình?** — Trung bình che lần chậm bất thường; p95 nghĩa là 19/20 lần đo nhanh hơn ngưỡng.
6. **`npm audit` vẫn còn báo lỗ hổng?** — Đã nâng mọi gói nâng được mà không phá vỡ phiên bản (backend 9 → 2, frontend 17 → 6) rồi chạy lại
   toàn bộ kiểm thử. Phần còn lại (mục 2.2): `uuid` không bị gọi theo cách gây lỗi, và bản vá đòi hạ Sequelize về 3.x; `minimatch` thuộc
   công cụ lint, chưa có bản vá, không nằm trong bản build.
7. **Vì sao còn 73 lỗi lint?** — Đều là kiểu viết thừa hưởng từ bản gốc, không gây lỗi chạy (mục 2.3). Lỗi có thể ảnh hưởng người dùng đã sửa;
   sửa hàng loạt 73 chỗ ở 15 trang có rủi ro làm hỏng giao diện đã kiểm thử, không đáng ở giai đoạn này.
8. **Đã có hơn 300 ca kiểm thử, sao vẫn phải rà giao diện bằng tay?** — Ca kiểm thử gọi thẳng API, không nhìn thấy giao diện. Khi rà 4 luồng
   đã tìm ra 4 lỗi mà mọi ca đều xanh (mục 4): 3 lỗi CSS làm nút / ô nhập hiện kiểu mặc định của trình duyệt và 1 lỗi route frontend
   chặn Thủ kho khỏi trang đối tác dù backend cho phép. Kịch bản chụp ảnh giữ lại được, nên lần sau chạy một lệnh là đi lại cả 4 luồng.
9. **Sao không cho Quản trị sửa / xoá thẳng phiếu nhập – xuất kho?** — Giá vốn tính *bình quân gia quyền liên hoàn*: mỗi phiếu xuất lấy giá
   bình quân tại thời điểm đó. Xoá hay sửa một phiếu nhập cũ làm sai đơn giá của mọi phiếu xuất sau nó và làm thẻ kho lệch tồn kho (K4).
   Nên huỷ bằng **phiếu đảo** (mục 7): sổ giữ nguyên, thêm một dòng ngược lại — đúng cách kế toán kho sửa sai.
10. **Huỷ phiếu nhập mà đã có phiếu xuất sau nó thì sao?** — Bị chặn. Lần xuất đó đã lấy giá bình quân *có tính* phiếu nhập này; trả lại
    đúng giá gốc lúc này sẽ làm méo giá vốn phần còn lại (ví dụ ở B5 F5.7: còn 10 cái mà giá chỉ 1.000 đ/cái). Trường hợp đó lập phiếu điều chỉnh.
    Điều kiện ban đầu (*"tồn và giá trị tồn đủ trả"*) được phát hiện là chưa đủ khi viết ca kiểm thử, nên đổi thành *"chưa có phiếu xuất sau phiếu nhập"*.
11. **Sao Quản trị không tự cấu hình được quyền cho từng người?** — Chọn có chủ đích (M0 mục 4.1): phân quyền bằng **gán 1 trong 5 vai trò**.
    Xưởng ít vai trò và ổn định; ma trận quyền cố định thì kiểm được trọn vẹn (K7: 66 route × 5 vai trò, 0 lệch), còn quyền tick tay theo
    người thì không còn bảng chuẩn nào để kiểm, dễ cấp nhầm mà không ai biết. Muốn mở rộng: thêm bảng vai trò – quyền vào CSDL và cho K7 đọc từ đó.

## 6. Nội dung cho báo cáo
- [x] Bảng ca kiểm thử + kết quả (`M8-bang-ca-kiem-thu.md`)
- [x] Kết quả đo theo chỉ số K1–K7 (mục 1.2) + đo hiệu năng (`M8-do-hieu-nang.md`)
- [x] Rà soát bảo mật (mục 2.1–2.2)
- [x] Hướng dẫn cài đặt & cấu hình (`HUONG-DAN-CAI-DAT.md`)
- [x] Ảnh chụp màn hình các chức năng — 46 ảnh theo 4 luồng B4 + phần sửa / xoá (`anh-giao-dien/README.md`, mục 4)

## 7. Bổ sung sửa / xoá chứng từ (04/11/2026 — theo yêu cầu SV)

Khi dùng thử, SV (đăng nhập Quản trị) thấy nhiều trang thiếu sửa / xoá. Rà cả 13 trang: các trang **danh mục** đã đủ thêm / sửa / xoá;
các trang **chứng từ** cố ý hạn chế. SV chọn bổ sung 4 việc — làm theo đúng quy trình (đặc tả → CSDL → API → giao diện → kiểm thử):

| # | Chức năng | Story / AC | API | Quy tắc chính |
|---|---|---|---|---|
| A | Phiếu QC: lưu nháp, sửa, xoá phiếu nháp | US-QC-05 (mới) | `DELETE /api/qaqc/:id` *(PUT đã có)* | Chỉ xoá phiếu **nháp** — chưa bao giờ cộng vào lệnh / ghi kho. Phiếu đã ghi kho chỉ sửa ghi chú |
| B | Xoá phiếu đề nghị chờ duyệt | US-QD-06 AC7–AC9 | `DELETE /api/phieudenghi/:id` | Chỉ *Chờ duyệt*; **người lập hoặc Quản trị**; Thủ kho bỏ phiếu bằng *Từ chối* (có lý do) |
| C | Sửa lệnh sản xuất | US-QD-04 AC5–AC7 | `PUT /api/lenhsx/:id` | Chỉ *Chưa thực hiện*; lệnh từ kế hoạch giữ sản phẩm theo kế hoạch; đã có phiếu QC thì không đổi sản phẩm |
| D | Huỷ phiếu kho bằng phiếu đảo | US-AD-06 (mới) | `POST /api/phieunhapxuat/:id/huy` | Chỉ Quản trị, phiếu lập tay; đảo đúng số lượng và **đơn giá gốc**; chặn nếu đã có phiếu xuất sau phiếu nhập |

- **CSDL v7** (B5 S7, `schema.sql` + `nang-cap-v7.sql` cho CSDL đang dùng): loại `XUAT_DAO` / `NHAP_DAO`, `PhieuNhapXuat.phieuGocId`,
  `CK_PNX_dao`, `CK_PNX_khacGoc`, `UX_PNX_PhieuGoc` → 46 FK · 51 CHECK; `test_schema.sql` thêm 5 ca (48–52). Ca 52 ban đầu đoán Id bằng
  `IDENT_CURRENT` → bị **khoá ngoại** chặn (sai lý do, ca xanh mà không chứng minh gì) → viết lại để đúng `CK_PNX_khacGoc` chặn.
- **Giá vốn:** `tinhGiaVon()` thêm chế độ *xuất theo đơn giá chỉ định* (chỉ dùng khi đảo); `ghiBienDongKho()` vẫn là điểm ghi kho duy nhất.
- **Tài liệu:** B3 28 story / 140 AC · B5 34 chức năng (F5.7 mới) · M0 4.1 thêm P27 · SRS dựng lại 0 lỗi / 0 cảnh báo · ERD + từ điển dữ liệu sinh lại.
- **Kiểm thử:** 31 ca API mới (`mod4.suaXoaQC`, `mod5.xoaPhieuDeNghi`, `mod4.suaLenh`, `mod5.huyPhieuKho` + 4 ca K7) → **333/333**; mỗi phiếu đảo
  kiểm lại K4 cho mặt hàng đó (tồn = thẻ kho cuối, giá trị = Σ nhập − Σ xuất). Ảnh 38–46 do kịch bản chụp đi qua **giao diện thật** — cũng là bước
  kiểm giao diện của 4 chức năng. Đo lại hiệu năng: 22/22, K4 0 lệch (mục 1.5).
- **Kiểm thử đột biến phần phiếu đảo** (cài lỗi rồi trả mã về, như mục 1.6): bỏ điều kiện *"đã có phiếu xuất sau"* → đỏ đúng US-AD-06 AC4;
  đảo phiếu nhập theo **giá bình quân** thay vì đơn giá gốc → đỏ US-AD-06 AC1 (giá trị tồn không về 1.000.000 đ) cùng các ca dùng lại phiếu đó.

### 7.1. Lỗi chập chờn khi chạy kiểm thử — đã tìm ra nguyên nhân và sửa

**Hiện tượng:** một lần `npm run test:baocao`, cả file `baoMat.test.js` hỏng sau 1,2 s mà không ca nào của nó kịp báo kết quả (330 ca thay vì 333).
Chạy lại thì đạt. Lần đầu **mất dấu** vì lọc bớt đầu ra màn hình và chạy lại ghi đè `ket-qua-api.json` → phải truy lại bằng thí nghiệm.

| # | Thí nghiệm | Kết quả | Kết luận |
|---|---|---|---|
| 1 | 12 × "tạo lại CSDL rồi chạy ngay `baoMat`" + 4 × cả bộ, giữ trọn nhật ký | 16/16 đạt | Không tái tạo bằng cách chạy lại thường |
| 2 | Event Log: 129 lần *"Starting up database"* trong 30 phút — mọi CSDL đồ án bật **`AUTO_CLOSE`** (mặc định của SQL Express) | — | Nghi CSDL đang đóng / mở khi tiến trình mới kết nối |
| 3 | 300 lần mở → truy vấn → đóng kết nối liên tục (CSDL khởi động lại 193 lần) | 0 lỗi | **Loại** giả thuyết `AUTO_CLOSE` |
| 4 | `supertest` + app **chung tiến trình**, 6.000 request **chỉ đọc** | Không sập | Đọc thôi chưa đủ |
| 5 | Như 4 nhưng **trộn ghi** (1/3 là phiếu nhập mua) | **Sập 3/3** (`0xC0000409`, không in gì) | **Tái tạo được** |
| 6 | Như 5, tắt mã hoá TLS kết nối CSDL | Sập 2/3 | Không phải OpenSSL |
| 7 | Ghi 12.000 phiếu chung tiến trình **không qua HTTP** | Không sập | Cần có HTTP |
| 8 | Ghi qua HTTP, backend **tiến trình riêng** (`fetch`) | Không sập (12.000 request) | Cần chung tiến trình |
| 9 | Chung tiến trình, 1 server dùng chung, khách **`fetch`** | Không sập (18.000) | Lỗi ở đường khách của `supertest` |
| 10 | Như 9 nhưng khách `supertest` mặc định / có **keep-alive `maxSockets: 1`** | Sập 3/3 · **không sập** (18.000, 1 kết nối) | **Nguyên nhân:** mở – đóng kết nối TCP dồn dập |

**Nguyên nhân:** `supertest` mặc định mở **một kết nối TCP mới cho mỗi request** rồi đóng ngay. Khi hai đầu kết nối nằm **chung một tiến trình**
(cách mọi file kiểm thử dùng), nhịp mở – đóng socket dồn dập kèm tải ghi làm `node.exe` (Node 24.15, Windows) **sập ở tầng native** — không có
module native nào trong `node_modules`, nên lỗi nằm trong chính Node; không sửa được Node nhưng **tránh được đường gây lỗi**.

**Sửa** (`tests/helpers/api.js`): một server lắng nghe sẵn + **một kết nối giữ lại** (`http.Agent({ keepAlive: true, maxSockets: 1 })`).
`maxSockets: 1` là bắt buộc — `supertest` trả kết quả *trước khi* socket cũ về lại agent, không giới hạn thì request sau lại mở socket mới
(đo được: 200 request → 201 kết nối). Bốn ca "hai người cùng lúc" chỉ có một request HTTP đang chạy (người kia thao tác thẳng trên CSDL) nên
không bị xếp hàng sai. Kèm theo: `nen.test.js` thôi gọi `request(app)` riêng; `baoMat.test.js` đóng kết nối CSDL khi xong như mọi file.

**Kiểm chứng:** đúng thí nghiệm 5 (từng sập 3/3) chạy lại bằng helper mới — **3 × 8.000 request, 0 lần sập**, 1 kết nối TCP mỗi lần;
cả bộ 3 lần liên tiếp **333/333**; nhanh hơn: **65 s** so với 78 s của bản cũ (đo cùng điều kiện).

**Chống mất dấu lần sau:** reporter `baoCaoJson.js` giữ thêm loại lỗi, mã thoát, tín hiệu và 40 dòng stderr cuối của file hỏng (đã thử bằng
một file tự chết giữa chừng: ghi đúng mã thoát 7 và dòng stderr); `test:baocao` có ca hỏng thì cất bản kết quả vào `kiem-thu/lan-hong/`
(không bị lần sau ghi đè) và in rõ chi tiết ra màn hình.

> **`AUTO_CLOSE` — đã tắt (04/11, SV đồng ý).** Không phải nguyên nhân lỗi trên (thí nghiệm 3) nhưng làm CSDL tự đóng mỗi khi hết kết nối.
> Tắt trên cả 4 CSDL đồ án, và `chay-sql.ps1 -TaoLai` tự tắt cho CSDL tạo mới (`db:demo`, `db:test`, `chup:anh`, `test:hieunang`).
> Đo 300 lần mở → truy vấn → đóng kết nối: bật — CSDL khởi động lại **193 / 237 lần** (2 lần đo), 15,4 s / 33,9 s · tắt — **0 lần**, 16,0 s.
> Lợi ích chắc chắn là CSDL thôi tự đóng / mở; tốc độ thì 2 lần đo lúc bật chênh nhau gấp đôi (theo tải máy) nên **không kết luận** nhanh hơn. Thời gian cả bộ `npm test` không đổi (đối chứng: bật 121,7 s · tắt 118–125 s) — ở đó
> phần lớn là nạp thư viện (riêng `tedious` ~0,9 s / tiến trình). Cả bộ chậm hơn sáng 04/11 (65 s) là do môi trường máy, cùng mã nguồn.

## 8. Chuyển dữ liệu thật: danh mục, BOM, tồn kho (04/11 + 09/11/2026 — SV chọn)

**Vì sao:** CSDL demo chỉ có dữ liệu mẫu (14 mã, 4 BOM), trong khi app thật của xưởng có 832 mã và 161 BOM. SV chọn **thay hẳn CSDL demo
`SmartFactory`** bằng dữ liệu thật: hàng hoá, tổ, kho, đối tác, thông tin công ty, BOM (04/11) và **tồn kho hiện tại** (09/11 — để kế hoạch báo đủ / thiếu
sát thực tế). **Không** chuyển người dùng (giữ 5 tài khoản demo), chứng từ hay thẻ kho cũ. CSDL kiểm thử, CSDL chụp ảnh và CSDL đo hiệu năng **vẫn dùng `sample_data.sql`**, nên 333 ca
kiểm thử và 46 ảnh không bị ảnh hưởng.

**Hai bước, tách nhau có chủ ý** (`DATN/chuyen-du-lieu/`):

| Bước | Lệnh | Việc |
|---|---|---|
| 1 | `xuat-mongo.mjs` *(đã gỡ khỏi repo 16/11)* | **Chỉ đọc** MongoDB của xưởng (`find()`, không có lệnh ghi) → `snapshot/mongo.json`. Mượn chuỗi kết nối + driver của app thật lúc chạy, không lưu lại. Chạy 2 lần (04/11, 09/11) rồi gỡ theo quyết định của SV, để mã nộp không còn file nào trỏ tới cấu hình app thật — bản đồ án không kết nối được MongoDB của xưởng. Bản cuối xem lịch sử git (commit `bf66d60`) |
| 2 | `cd backend && npm run db:demo:that` | `tao-sql.mjs` kiểm tra + biến đổi → `snapshot/du-lieu-that.sql`, rồi `chay-sql.ps1 -TaoLai` dựng lại `SmartFactory` (schema → hàm BOM → dữ liệu) và tự đối chiếu số dòng (5/5) |
| Kiểm | `node DATN/chuyen-du-lieu/doi-chieu.mjs` | Bóc tách **mọi** thành phẩm ở **cả hai** chế độ bằng hàm SQL, so với bóc tách tính lại trên dữ liệu Mongo **gốc** |

`snapshot/` nằm trong `.gitignore` vì đó là dữ liệu kinh doanh thật. Máy của hội đồng không có thư mục này, nên vẫn cài bằng `db:demo` (dữ liệu mẫu).

**Quy tắc chuyển** (gặp lỗi nặng thì dừng và không sinh file — mồ côi, quá độ dài cột, ngoài CHECK, vòng lặp BOM, > 1 BOM đang dùng / thành phẩm):

| Phát hiện trên dữ liệu thật | Xử lý |
|---|---|
| **Mã trùng khi không phân biệt hoa thường:** `GT01-70005` / `gt01-70005` / `Gt01-70005`. Mongo phân biệt hoa thường nên chấp nhận cả ba; SQL Server (`Vietnamese_CI_AS`) thì không | Giữ bản đang nằm trong BOM, bỏ 2 bản còn lại (cùng tên, không BOM nào dùng) và in ra danh sách bỏ |
| **Rác kiểm thử UAT:** `UATVT-…`, `UATTP-…` + 1 BOM, do script UAT tạo thẳng trên CSDL thật ngày 13/05/2026 rồi không dọn | Bỏ (quy tắc: mã bắt đầu `UAT`) |
| **2 BOM túi combo có dòng vật tư trùng** (cố ý: combo 2 món — DATABASE.md mục 5.1) | Gộp cộng dồn (cùng hao hụt 0% nên bóc tách ra đúng như cũ) |
| `HangHoa.toSanXuat` là chuỗi tự do — chỉ 1/832 mã có điền, và ghi `CPS` = **mã** tổ chứ không phải tên | Tra theo mã **hoặc** tên tổ; không khớp thì tạo tổ ngừng dùng (M3 mục 7) — lần này khớp hết |
| Đơn vị tính viết nhiều kiểu (`Cái`, `cuộn`/`Cuộn`, `mét`/`Met`, `Lit`/`Lít`…) | Giữ nguyên; làm tròn theo ĐVT đã so sánh không phân biệt hoa thường / dấu (`fn_LamTronTheoDVT`) |
| 75/98 thành phẩm có **mã = tên** (vd `BP01SEFY`) | Giữ nguyên — dữ liệu gốc của xưởng, để xưởng tự chuẩn hoá |
| 1 BOM có "thành phẩm" thuộc loại `VAT_TU` | Chính là BOM rác UAT ở trên → đã bỏ |
| **Tồn kho của mã trùng:** `GT01-70005` và `Gt01-70005` cùng tồn 142 | Coi là nhập trùng, giữ 142 — **không** cộng thành 284. Hai bản trùng mà tồn khác nhau thì dừng, không đoán |
| 275 dòng tồn = 0 | Giữ trong `TonKho` cho khớp danh sách app thật, không sinh phiếu / thẻ kho (`CK_PNXCT_soLuong`, `CK_TheKho_khongAm` yêu cầu > 0) |
| 13 mã ĐVT rời rạc có tồn lẻ (vd `GT05-70039` = 1,5 Cái) | Giữ nguyên số trên hệ thống cũ |

**Kết quả:** 828 mã hàng (832 trên Mongo − 2 mã rác UAT − 2 bản trùng mã) · 160 BOM · 1.328 dòng vật tư (1.337 − 8 dòng gộp − 1 dòng UAT)
· 4 tổ · 2 kho · 2 đối tác · thông tin công ty. Tổ trưởng demo gắn với *Tổ May*. BOM sâu nhất 3 cấp, không có vòng lặp.

**Đối chiếu:** **320 lần bóc tách** (160 thành phẩm × nổ hết / chỉ cấp 1), **lệch 0**. Để biết phép đối chiếu có bắt được sai không, đã cố ý
cộng 0,5 vào một dòng BOM của phôi trong SQL: script báo **lệch 3** (ở chính phôi đó và ở thành phẩm dùng phôi, cả hai chế độ), trả lại thì về 0.
Trên giao diện: trang BOM hiện 160 thành phẩm; bóc tách 100 *Lưng ghế 90 dày vàng* qua API mất 75 ms.

**Tồn kho (09/11):** 755 dòng, **480 mã còn tồn**, tổng số lượng 55.119,397. Toàn bộ ghi thành **một phiếu `NHAP_KHAC` `PN-0001` "tồn đầu kỳ"**, để
`TonKho`, phiếu và `TheKho` khớp nhau; `sp_DongBoSequence` cho phiếu kế tiếp lấy `PN-0002`. File SQL ghi thẳng 3 bảng như `sample_data.sql` (nạp ban đầu khi CSDL
còn trống) — **khác với SRS 0.4** vốn định ghi tồn đầu kỳ qua F5.0, nên kết quả được đối chiếu riêng như dưới đây. Tự đối chiếu sau khi nạp **10/10**; `doi-chieu.mjs` so **từng mã: lệch 0**, tổng số lượng khớp
đúng (cố ý +1 vào một mã: báo lệch 1, trả lại về 0). Thử trên API: thẻ kho có dòng tồn đầu kỳ `0 → 2.399`, báo cáo N-X-T ra 480 mã, nhập thêm 1 đơn vị lấy
đúng mã `PN-0002` và tồn lên 2.400 (đã nạp lại CSDL để bỏ phiếu thử). Bóc tách 100 *Lưng ghế 90 dày vàng*: 44 vật tư, 29 đủ, 15 thiếu, 59 ms.

**Hạn chế (nói thẳng với hội đồng):**
- Số tồn là số **trên hệ thống cũ**, lần cập nhật cuối **09/09/2026**, chưa kiểm kê đối chiếu với kho thực tế.
- Chỉ **3/480 mã có giá**, tổng giá trị tồn khoảng 1 triệu đồng → **không dùng làm số giá trị tồn kho thật**; khớp tình trạng "chờ kế toán điền giá" của hệ giá thành.
- Vì là phiếu đầu tiên, báo cáo N-X-T của kỳ chứa ngày trích hiện số này ở cột **Nhập trong kỳ**; từ kỳ sau mới nằm ở **Tồn đầu kỳ**.
- Không có lịch sử giao dịch trước ngày trích. Dữ liệu là bản chụp tại một thời điểm: app thật đổi thì phải chạy lại bước 1.

**Chứng từ demo trên nền dữ liệu đã chuyển (16/11 — SV yêu cầu "có dữ liệu demo ở các page"):** danh mục / BOM / tồn đã chuyển sang, nhưng chưa có
chứng từ nên trang kế hoạch, lệnh, QC, phiếu đề nghị, dashboard trống. `tao-chung-tu-demo.mjs` (tự chạy sau `db:demo:that` qua hook
`postdb:demo:that`) dựng **chứng từ minh hoạ** bằng chính API của ứng dụng — 62 lệnh gọi, đăng nhập đúng vai trò — nên tồn kho, thẻ kho,
giá vốn, mã chứng từ, trạng thái lệnh / kế hoạch đều do nghiệp vụ thật tính ra. Đơn giá nhập mua là **giá minh hoạ**; ghi chú chứng từ
không đánh dấu "(demo)" (SV chốt 16/11). Dùng các mã hàng có đủ tồn cho vật tư cấp 1.

| Trang | Có gì |
|---|---|
| Kế hoạch | 6 KH, đủ trạng thái: Đang lập · Chờ duyệt (lưng ghế 90 vàng — bóc tách báo thiếu) · 3 Đã duyệt · Hoàn thành (tự chuyển khi lệnh xong) |
| Lệnh SX | 5 lệnh: Chưa thực hiện · 2 Đang thực hiện (12/20, 6/15) · Chờ QC (lệnh độc lập Tổ May) · Hoàn thành |
| QC | 6 phiếu: đầu vào, đầu ra (đạt / huỷ, đạt / sửa lại), kiểm xuất kho xác suất, hàng trả lại (đạt 1 → giải phóng cách ly, huỷ 1), 1 phiếu nháp |
| Phiếu đề nghị | Xuất NVL (hoàn tất) → trả lại hàng lỗi → xuất bù (chờ duyệt) · tổ trưởng xin NVL · xuất bán (đã duyệt) · điều chuyển (chờ duyệt) · nhập NVL (từ chối) |
| Phiếu kho | Tồn đầu kỳ `PN-0001` · nhập mua · xuất bán · kiểm kê thừa · các phiếu sinh tự động từ phiếu đề nghị và QC (PX, PCL, xuất huỷ) |
| Trang chủ / Tiến độ tổ | KPI kế hoạch, tỷ lệ đạt QC 91,1 % · tổ trưởng Tổ May thấy lệnh chờ QC và phiếu của tổ |

`doi-chieu.mjs` nay so tồn với **phiếu tồn đầu kỳ `PN-0001`** (không phải tồn hiện tại, vì chứng từ demo đã làm tồn đổi): 480 mã, lệch 0.
Trình bày với hội đồng: *danh mục, BOM, tồn đầu kỳ chuyển từ hệ thống bản MongoDB — theo SV, đó cũng là dữ liệu SV nhập để chạy thử,
chưa phải số liệu sản xuất chính thức; chứng từ phát sinh sau đó là kịch bản chạy qua hệ thống.*

## 9. Import Excel và kiểm kê tồn kho (16/11/2026 — theo yêu cầu SV)

SV dùng thử và yêu cầu: trang **Hàng hoá, BOM, Tồn kho** có nút nạp file Excel và thêm / sửa / xoá. Hàng hoá và BOM đã có thêm / sửa / xoá;
phần mới là ba chức năng dưới đây (B3: US-AD-07, US-QD-07, US-TK-06 · B5: F2.6, F3.6, F5.8 · M0: P28).

| Trang | Mới | Cách làm |
|---|---|---|
| Hàng hoá | **Import Excel** | Mã mới → thêm, mã đã có → cập nhật (ô trống giữ giá trị cũ). Nhận tên loại tiếng Việt, tổ theo mã hoặc tên |
| Định mức BOM | **Import Excel** | Mỗi dòng một vật tư; cùng mã sản phẩm gộp thành một định mức, thay định mức cũ. Dùng **chung hàm ghi với form** nên vẫn kiểm vòng lặp |
| Tồn kho | **Import kiểm kê**, nút **Sửa**, **Xoá** từng dòng *(Quản trị, Thủ kho)* | Nhập **số thực tế**; hệ thống tự lập phiếu *Nhập khác* / *Xuất khác* cho phần chênh lệch qua F5.0 |

**Ba quyết định cần giải thích được:**
1. **Sửa / xoá tồn kho không sửa thẳng con số.** Nếu cho ghi đè `TonKho` thì tồn đổi mà thẻ kho không có dòng nào, báo cáo N-X-T lệch, và có đường ghi kho thứ hai
   (trái D8 — bản gốc có đúng lỗi này ở `/tonkho/update`). Nên "sửa" = kiểm kê: chênh lệch thành chứng từ, xem lại được ở thẻ kho, huỷ được bằng phiếu đảo.
   "Xoá" = đưa tồn về 0 bằng phiếu xuất khác. Trang tồn kho liệt kê mọi mã hàng (kể cả tồn 0) nên "thêm" cũng chính là nhập số thực tế cho mã đang 0.
2. **File có dòng lỗi thì không ghi dòng nào**, trả bảng *số dòng – mã – lý do*. Ghi phần đúng trước thì người dùng phải dò dòng nào đã vào; sửa file rồi nạp lại gọn hơn.
3. **Đọc file ở trình duyệt, kiểm tra ở máy chủ.** Trình duyệt chỉ đổi `.xlsx` thành JSON (thư viện `read-excel-file`, tải khi mở hộp thoại); mọi quy tắc
   nằm ở API nên gọi thẳng API cũng không lách được. Số ghi kiểu `15.000` bị chặn (máy hiểu thành 15); `0,5` được hiểu là 0.5.

**Kiểm thử:** `tests/mod7.importKiemKe.test.js` — 17 ca / 15 AC, chỉ dùng mã tự tạo `IMP-…` nên không đụng dữ liệu mẫu. Cả bộ **353/353**, AC **155/155**, K7 **69 route**,
SRS 0 lỗi / 0 cảnh báo, `npm run build` được. Thử trên trình duyệt (CSDL demo): nạp file kiểm kê 3 dòng có 1 mã sai → hiện đúng dòng 5 và lý do, tồn không đổi;
sửa tồn `GT01-10001` 49 → 52 → sinh `PN-0005`, bảng cập nhật ngay. **Chưa thử trên trình duyệt:** nút *Tải file mẫu* (thư viện ghi file đã thử ở Node, ghi rồi đọc lại đúng)
và bước nạp thành công ở hai trang Hàng hoá, BOM (API của chúng đã có ca kiểm thử).

**Tiến độ tổ không có dữ liệu:** trang mở tổ đầu tiên (Tổ Composite) mà kịch bản demo chưa có lệnh nào của tổ này → bổ sung vào `tao-chung-tu-demo.mjs`
một kế hoạch đã duyệt, lệnh đang làm 6/15 và một phiếu xin NVL chờ duyệt cho Tổ Composite (62 lệnh gọi API).

**Thư viện thêm (frontend):** `read-excel-file`, `write-excel-file` — `npm audit` không thêm cảnh báo nào.
