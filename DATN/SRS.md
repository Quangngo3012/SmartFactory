# Đặc tả yêu cầu phần mềm (SRS) — SmartFactory — Hệ thống quản lý sản xuất & kho

| | |
|---|---|
| **Đề tài** | Xây dựng ứng dụng Web quản lý sản xuất và kho cho Doanh Nghiệp — triển khai thực tế tại Công ty TNHH Gia Thái (DOCTORLOAN) |
| **Sinh viên** | Ngô Quang — Trường Đại học Lạc Hồng |
| **GVHD** | Nguyễn Minh Phúc |
| **Phiên bản** | 1.0 — 26/10/2026 |
| **Vị trí trong quy trình** | Khung *"6 bước triển khai dự án phần mềm"* của GVHD — **Bước 6, Khâu 2**: nối kết quả Bước 1–5 thành một file Markdown, rà soát xung đột logic |
| **Đọc kèm** | `SYSTEM-PROMPT.md` (Khâu 3 — vai trò, tech stack, schema cố định cho AI lập trình) |

> ⚙️ **File này được sinh tự động** bởi `srs/build-srs.mjs` từ `srs/00-mo-dau.md` + `B1`…`B5` + sơ đồ `diagrams/uf-*.mmd`
> + `sql/schema.sql`. **Không sửa tay** — sửa file nguồn rồi chạy `node DATN/srs/build-srs.mjs`.
> Mỗi lần chạy, script rà soát lại 13 tiêu chí nhất quán + đếm tiến độ hiện thực API (Phụ lục A).

## Mục lục

- Phần 0 — Giới thiệu, quyết định chung và kết quả rà soát
- Bước 1 — Định hình ý tưởng & đánh giá tính khả thi
- Bước 2 — Tác nhân (Actor) & Hành vi (Behavior)
- Bước 3 — User Stories & Acceptance Criteria
- Bước 4 — Sơ đồ luồng người dùng (User Flow)
- Bước 5 — Thiết kế module & đặc tả chức năng Input – Processing – Output
- Phụ lục A — Kết quả rà soát tự động
- Phụ lục B — Khung CSDL (đọc từ `sql/schema.sql`)

## Phần 0 — Giới thiệu, quyết định chung và kết quả rà soát

### 0.1 Mục đích và người đọc

Tài liệu gom toàn bộ hồ sơ phân tích (Bước 1–5) vào **một nguồn duy nhất** để:

| Người đọc | Dùng để |
|---|---|
| GVHD | Duyệt phạm vi, yêu cầu, thiết kế trước khi sinh viên code |
| Sinh viên | Căn cứ kiểm thử nghiệm thu (đối chiếu từng AC) và viết báo cáo |
| AI lập trình (Claude Code) | Ngữ cảnh đầy đủ để code **từng module** mà không tự đoán nghiệp vụ — đọc kèm `SYSTEM-PROMPT.md` |

**Phạm vi:** bản đồ án chuyển hệ thống QLSX đang chạy thật tại xưởng (Node.js + MongoDB) sang **SQL Server**, giữ Node.js/Express + React.
31 user story / 155 tiêu chí chấp nhận / 37 chức năng / 6 module *(sau bổ sung sửa / xoá chứng từ 04/11 — schema v7 — và import Excel + kiểm kê 16/11)*. Ngoài phạm vi: xem mục 0.4 (bảng X10) và mục 0.5.

### 0.2 Cách đọc và thứ tự ưu tiên khi các phần lệch nhau

| Phần | Trả lời câu hỏi | Dùng khi |
|---|---|---|
| Phần 1 — Bước 1 | Làm gì, vì sao, đo thành công bằng gì (K1–K7) | Chốt phạm vi, nghiệm thu cuối |
| Phần 2 — Bước 2 | Ai dùng, ai được làm gì | Phân quyền từng API |
| Phần 3 — Bước 3 | Người dùng thấy hệ thống phản hồi thế nào (AC Given–When–Then) | Viết ca kiểm thử, nghiệm thu |
| Phần 4 — Bước 4 | Màn hình, thao tác, vòng lặp lỗi | Làm giao diện |
| Phần 5 — Bước 5 | API, quy tắc xử lý, bảng CSDL (I-P-O) | Làm backend |
| Phụ lục A, B | Kết quả rà soát tự động · khung 24 bảng | Kiểm tra trước khi code |

**Khi hai phần nói khác nhau**, căn cứ theo thứ tự:

1. `sql/schema.sql` + `sql/bom_mrp.sql` — tên bảng, cột, kiểu, ràng buộc (đã kiểm thử 52/52 ca).
2. **AC ở Phần 3** — hành vi người dùng thấy được, kể cả câu thông báo nguyên văn.
3. **Phần 5** — cách hiện thực.
4. Phần 1, 2, 4.

Gặp chỗ lệch thì **không tự chọn một bên**: ghi vào mục 0.4, sửa file nguồn, chạy lại `build-srs.mjs`.

### 0.3 Quyết định kỹ thuật đã chốt (áp dụng cho mọi module)

| # | Quyết định | Lý do |
|---|---|---|
| D1 | CSDL **SQL Server 2019 Express** `.\SQLEXPRESS`, database `SmartFactory`. Cấu trúc do `sql/*.sql` quản lý — **không dùng `sequelize.sync()`** hay migration tự sinh | Ràng buộc CHECK, chỉ mục lọc, hàm, thủ tục viết tay chính xác hơn; ORM tự sinh sẽ bỏ sót hoặc ghi đè |
| D2 | ORM **Sequelize 6** + driver **`tedious`**. Kết nối bằng **login SQL riêng** chỉ có quyền trên `SmartFactory` | `tedious` không đăng nhập bằng tài khoản Windows đang chạy; login riêng đúng nguyên tắc quyền tối thiểu |
| D3 | Logic tập hợp nặng nằm ở CSDL: bóc tách BOM, đã cam kết, kiểm vòng lặp = hàm trong `sql/bom_mrp.sql`; sinh mã chứng từ = `sp_SinhMa`. Node gọi bằng `sequelize.query` **có tham số** | Một chỗ duy nhất chứa thuật toán, đã kiểm thử bằng SQL; CTE đệ quy nhanh hơn nhiều vòng truy vấn từ Node |
| D4 | Khoá chính `INT IDENTITY`; JSON trả về khoá tên **`id`** (bỏ `_id` của MongoDB); khoá ngoại tên `<doiTuong>Id`. **Đường dẫn API giữ nguyên** bản đang chạy; **tên trường JSON theo Phần 5**. Giao diện React được sửa theo từng module ở bước UI — chỉ sửa phần gọi API và tên trường, giữ bố cục / CSS | Giữ `_id` trong hệ quan hệ là vay mượn khó giải thích khi bảo vệ; quy trình của GVHD vốn làm UI ngay sau API của từng module |
| D5 | Bản đồ án chạy **backend cổng 5002**, **frontend cổng 5175**; kết nối SQL Server qua **TCP cổng tĩnh 1433** (không cần dịch vụ SQL Browser). `backend/.env` viết mới (không copy từ app thật) bằng `npm run db:login`; `backend/.env.example` để commit | 5001 / 5173 là app thật của xưởng (chạy song song được); 5000 bị phần mềm camera chiếm. Không bao giờ chạm MongoDB Atlas của xưởng |
| D6 | Thư mục backend: `app.js` (ứng dụng Express) + `server.js` (khởi động), `config/db.js`, `models/` (model Sequelize, thêm theo từng module), `services/` sẽ tạo cho nghiệp vụ dùng chung: `services/mrpService.js`, `services/khoService.js`, `services/giaVon.js`, `services/dongBoQC.js`, `services/hangTraLai.js`. `controllers/`, `routes/`, `validators/`, `middleware/` giữ tên file của bản gốc. Code Mongoose gốc chuyển nguyên vào `backend/_mongo/` (chỉ tham khảo, không chạy) — module nào chuyển xong thì xoá phần tương ứng ở đó | Code mới nằm đúng chỗ chuẩn, không lẫn với code cũ; tách nghiệp vụ dùng chung khỏi controller (B5 mục 1.2–1.3); luôn có một bản chạy được với các module đã chuyển |
| D7 | Thao tác đụng nhiều bảng = **một** `sequelize.transaction()`. Đọc tồn kho để ghi dùng `WITH (UPDLOCK, ROWLOCK)`. Hạn mức (trả lại, xuất bù) **kiểm lại bên trong transaction** | Hai người thao tác cùng lúc không trừ trùng một lượng tồn (US-TK-05 AC6) |
| D8 | **Một điểm ghi kho** `ghiBienDongKho()` (F5.0) và **một công thức giá vốn** `tinhGiaVon()` | Bản đang chạy có hai đường ghi kho — sửa một quên một là lệch số lượng với giá trị tồn |
| D9 | Số lượng, đơn giá `DECIMAL(18,4)`; tiền `DECIMAL(18,2)`. Lượng vật tư **làm tròn theo ĐVT đúng một lần ở cuối** (`fn_LamTronTheoDVT`) | Làm tròn trong đệ quy làm phồng nhu cầu (US-QD-02 AC3) |
| D10 | JWT hạn **30 ngày** như bản đang chạy; `protect` đọc lại tài khoản **mỗi request** nên khoá tài khoản có hiệu lực ngay. bcrypt salt 10; Helmet; CORS theo danh sách; giới hạn đăng nhập 100 lần / 15 phút; **phân quyền ở backend mọi route**; ẩn chi tiết lỗi khi `NODE_ENV=production` | Phần mềm nội bộ, một xưởng. Access token 2 giờ + refresh token (như ví dụ của GVHD) để ở hướng phát triển |
| D11 | Kiểm thử bằng `node:test` + `supertest` trên CSDL riêng **`SmartFactory_Test`**, `npm test` tự tạo lại nó từ `sql/*.sql` (bằng `sql/chay-sql.ps1`) trước mỗi lần chạy; `config/db.js` từ chối chạy kiểm thử trên CSDL không mang đuôi `_Test`. Mỗi AC có ≥ 1 ca kiểm thử **mang mã AC** trong tên (vd `US-TK-01 AC1`) | Truy vết thẳng AC → ca kiểm thử → đo được K1; mỗi lần chạy đều bắt đầu từ cùng một dữ liệu nên kết quả lặp lại được |

### 0.4 Kết quả rà soát xung đột logic

Rà soát bằng tay khi gộp + 13 tiêu chí tự động (Phụ lục A). Các chỗ lệch tìm được và cách đã xử lý:

| # | Phát hiện | Ở đâu | Đã xử lý |
|---|---|---|---|
| X1 | Số bảng ghi **23**, thực tế **24** (23 nghiệp vụ + `DanhMucMa` thêm ở schema v3 để sinh mã) | B1, tổng kết cũ | Sửa B1; R12 tự kiểm từ nay |
| X2 | B5 tự ghép `'LS-' + NEXT VALUE FOR seq_Lenh`, nhưng schema đặt tên `seq_LS` và đã có thủ tục `sp_SinhMa` | B5 mục 0, F3.3, F4.1, S1 | B5: backend **chỉ gọi `sp_SinhMa`** (D3) |
| X3 | `PUT /api/auth/users/:id` (sửa tài khoản, đổi vai trò) có trong B3 / B5 nhưng **bản đang chạy không có** — chỉ tạo / khoá / xoá. Ngược lại `DELETE /api/auth/users/:id` có ở code mà B5 chưa ghi | F1.4, F1.5 | F1.4 đánh dấu API mới 🔧; F1.5 bổ sung xoá |
| X4 | US-AD-01 AC4 đòi thông báo 403 *"Chỉ Admin mới có quyền…"* nhưng F1.6 chỉ mô tả `authorizeRoles` (thông báo khác) | F1.6 | Bổ sung middleware `admin` vào F1.6 |
| X5 | US-TK-05 AC5 có thông báo *"…chưa hoàn tất nhập hàng trả lại — chưa xuất bù được"*, Output của F5.2 không có | F5.2 | Bổ sung vào Output |
| X6 | Các API xem / sửa / xoá theo `:id` của kho, tổ, đối tác, BOM, lệnh có ở code, B5 ghi gộp hoặc bỏ sót | F2.3, F3.1, F4.1, F4.3 | Ghi tường minh từng API + quyền |
| X7 | Phần 5 dùng `id`, `thanhPhamId`, `soLuong`…; giao diện React đang dùng `_id` (107 chỗ / 12 file) và tên trường của MongoDB | Phần 5 ↔ `frontend/src` | Quyết định **D4** |
| X8 | Bản đang chạy: phát lệnh → kế hoạch `HOAN_THANH` ngay → vật tư thôi giữ chỗ dù chưa xuất kho — trái nguyên tắc "đã cam kết thiên về an toàn" | F3.4, F4.1 | Quyết định tạm **Q1** (mục 0.5), đã sửa F3.4, F4.1, F4.3, F4.5 |
| X9 | Bản đang chạy có hai đường ghi kho | B5 mục 1.2 | Đã hợp nhất ở F5.0 (D8) |
| X10 | Route có ở bản đang chạy nhưng không thuộc story nào | `backend/routes` | Bảng dưới |

**X10 — route ngoài các story:**

| Route | Quyết định |
|---|---|
| `GET /api/dashboard` | Trang chủ sau đăng nhập (số mặt hàng, dưới tồn tối thiểu, top 10 tồn, giá trị tồn). Không có story riêng → làm **cuối MOD-6** nếu còn thời gian (B1 mục 2.2); trong lúc chưa có, trang chủ chỉ hiện lời chào + lối tắt theo vai trò |
| `GET /api/khsx/tong-hop-vat-tu` | Tab "Tổng hợp vật tư" toàn xưởng (có trong ma trận phân quyền M0). Mở rộng của MOD-3, dùng lại `KHSX_NhuCau` → làm sau F3.5 nếu còn thời gian, **không tính vào K1** |
| `GET /api/hanghoa/:id/giachanh` | Ước tính giá thành theo BOM × giá vốn định mức — thuộc hệ tính giá thành (chưa làm ở bản đang chạy) → **ngoài phạm vi**, hướng phát triển |
| `POST /api/tonkho/init` · `POST /api/tonkho/import-bulk` · `POST /api/tonkho/update` | Bản gốc ghi **đè thẳng** số tồn — đường ghi kho thứ hai (trái D8), tồn đổi mà thẻ kho không có dòng nào. **Không làm.** *(16/11, SV yêu cầu import Excel + sửa / xoá tồn)* thay bằng **F5.8 kiểm kê** `POST /api/tonkho/kiem-ke`: chênh lệch thành phiếu nhập khác / xuất khác qua F5.0. Nạp BOM và danh mục hàng hoá từ Excel làm thành **F3.6**, **F2.6** (lúc đầu định để script chuyển dữ liệu lo) |

### 0.5 Câu hỏi mở — phương án mặc định tạm và trả lời

Câu hỏi ở cuối Bước 3 lúc viết SRS chưa có trả lời của xưởng / GVHD. Để code không bị chặn, đã dùng **mặc định tạm** dưới đây;
trả lời khác thì sửa đúng các chỗ ở cột cuối.

> **Đã có trả lời (2026-11-02):** Q1 — **không** (giữ mặc định) · Q2 — **không** (giữ mặc định) ·
> Q3 — **tổ trưởng được lập phiếu đề nghị**, không báo tiến độ (khác mặc định → đã làm: vai trò `TO_TRUONG`, `schema.sql` v6, US-TT-01…03, F6.4) ·
> S4 — **chuyển sang khoá ngoại** (khác mặc định → đã làm, `schema.sql` v5). Q4 chưa có trả lời, giữ mặc định.

| # | Câu hỏi | Mặc định tạm | Nếu đổi, sửa ở |
|---|---|---|---|
| Q1 | Phát lệnh có giải phóng vật tư đã giữ chỗ không? ✅ *Trả lời: không* | **Không.** Kế hoạch giữ `DA_DUYET` (vật tư vẫn giữ chỗ) tới khi lệnh của nó `HOAN_THANH`; mỗi kế hoạch một lệnh còn hiệu lực. Thà tạm báo thiếu (phần đã xuất vẫn bị giữ chỗ tới khi lệnh xong) còn hơn hứa trùng một lượng vật tư cho hai kế hoạch. Cách chính xác hơn — giữ chỗ tới khi **phiếu xuất NVL của lệnh** hoàn tất — cần nối phiếu đề nghị với lệnh (thêm khoá ngoại `lenhSanXuatId`) → hướng phát triển | F3.4, F4.1, F4.3, F4.5 |
| Q2 | Có cho làm vượt số yêu cầu không? ✅ *Trả lời: không* | **Không** — báo lỗi rõ ràng | F4.2 bước 2, US-QD-05 AC5 |
| Q3 | Ai được lập phiếu đề nghị? Tổ trưởng có tài khoản không? ✅ *Trả lời: tổ trưởng được lập phiếu đề nghị* | ~~Quản trị, Quản đốc, Thủ kho; tổ trưởng không có tài khoản~~ → **thêm vai trò Tổ trưởng** (v6): lập / theo dõi phiếu xuất NVL, trả lại hàng lỗi **của tổ mình**; xem tiến độ tổ (F6.4); **không** báo tiến độ, không xem tồn kho / kế hoạch / QC | F1.3, F1.4, F1.6, F5.2, F5.6, F6.4; B2, B3 (US-TT-01…03), M0 ma trận quyền, UC15 |
| Q4 | Thiếu thời gian thì giữ gì? | Giữ trọn 2 luồng: US-QD-02 → QD-03 → AD-03 → QD-04 → QD-05 → QC-03 và US-TK-01 → TK-02 → TK-04 | B1 mục 2.2 |
| S4 | Kho, tổ sản xuất lưu chuỗi tên hay khoá ngoại? ✅ *Trả lời: khoá ngoại — đã làm (v5)* | ~~Giữ chuỗi~~ → **khoá ngoại** `toSanXuatId`, `khoXuatId`, `khoNhapId`: CSDL tự chặn xoá tổ / kho đang dùng, đổi tên hiện ngay trên mọi chứng từ; tổ / kho *ngừng sử dụng* không gắn mới được | B5 mục 8 S4, F2.1, F2.3, F3.3, F4.1, F5.1, F5.2, F5.5 |

### 0.6 Thứ tự hiện thực và tiêu chí "xong" (Khâu 4)

**Thứ tự** (theo phụ thuộc, B5 mục 7):
`M1 nền` (kết nối SQL, model, xử lý lỗi tập trung) → **MOD-1** → **MOD-2** → **MOD-5** (F5.0, F5.1) → **MOD-3** → **MOD-4** (F4.1–F4.5)
→ **MOD-5** (F5.2–F5.6) → **MOD-4** (F4.6) → **MOD-6**.

Mỗi module đi đúng 3 lệnh của GVHD: **CSDL** (model khớp bảng có sẵn) → **API** → **giao diện**.

**Một module được coi là xong khi:**

1. Mọi API của module chạy trên SQL Server, đúng quyền — gọi thẳng API bằng vai trò sai nhận 403.
2. Mỗi AC của các story thuộc module có ≥ 1 ca kiểm thử tự động mang mã AC, **tất cả đạt**.
3. Giao diện của module chạy với API mới.
4. Code của module không còn dùng Mongoose.
5. Có mục *"Giải thích để phản biện"* (vì sao thiết kế như vậy) trong chương `M<n>` tương ứng.
6. `node DATN/srs/build-srs.mjs` không báo lỗi; `TASKS.md` được cập nhật.

### 0.7 Thuật ngữ và viết tắt

| Thuật ngữ | Nghĩa |
|---|---|
| AC | Acceptance Criteria — tiêu chí chấp nhận, viết dạng Given – When – Then |
| BOM | Bill of Materials — định mức vật tư: một sản phẩm cần những vật tư nào, bao nhiêu, hao hụt bao nhiêu % |
| NVL · BTP · TP | Nguyên vật liệu · bán thành phẩm · thành phẩm |
| MRP | Material Requirements Planning — bóc tách nhu cầu vật tư từ kế hoạch sản xuất theo BOM |
| Chỉ cấp 1 / Nổ hết | Bóc tách dừng ở thành phần trực tiếp / đi tới NVL gốc qua mọi cấp BOM |
| KHSX · Lệnh SX | Kế hoạch sản xuất (cần duyệt, giữ chỗ vật tư) · lệnh giao tổ sản xuất làm |
| QC (QA/QC) | Kiểm tra chất lượng: đầu vào, hàng xuất kho, đầu ra (nghiệm thu lệnh), hàng trả lại |
| Phiếu đề nghị (PDN) | Phiếu xin xuất / nhập kho, phải duyệt rồi mới ghi kho. Mã: PDNX xuất NVL · PDDC điều chuyển · PDXB xuất bán · PDNN nhập NVL · PDTL trả lại NVL lỗi |
| PCL | Phiếu giải phóng cách ly — chuyển hàng QC đạt từ tồn cách ly về tồn thường |
| Tồn thường · tồn cách ly | Hai ô tồn của một mặt hàng: hàng dùng được · hàng lỗi đang chờ QC (không xuất được, không tính tồn khả dụng) |
| Đã cam kết | Tổng nhu cầu của các kế hoạch *Chờ duyệt* + *Đã duyệt*, cộng **cùng cấp** bóc tách |
| Tồn khả dụng | Tồn thường − đã cam kết (có thể âm) |
| Cần mua thêm | max(0, cần − tồn khả dụng) |
| Giá vốn bình quân gia quyền liên hoàn | Mỗi lần nhập tính lại đơn giá bình quân = tổng giá trị tồn / tổng số lượng; xuất theo đơn giá đang có |
| Giá vốn định mức | Giá nhập tay / import CSV (`HangHoa.giaVon`), dùng ước tính — khác giá vốn thực tế ở `TonKho` |
| Thẻ kho | Nhật ký từng biến động kho: tồn trước, số lượng, tồn sau, đơn giá vốn |
| NXT | Báo cáo nhập – xuất – tồn theo kỳ |
| ĐVT đếm / ĐVT đo | Cái, Bộ… (làm tròn lên) / Met, Kg, Lít… (giữ số lẻ) |
| I-P-O | Input – Processing – Output: cách đặc tả một chức năng ở Bước 5 |
| Transaction · rollback | Nhóm thao tác CSDL thành công hết hoặc huỷ hết |
| CTE đệ quy | Câu truy vấn SQL tự gọi lại chính nó — dùng duyệt BOM nhiều cấp |
| SEQUENCE | Bộ đếm của SQL Server, cấp số không bao giờ trùng — dùng sinh mã chứng từ |
| 🔧 | Hành vi bản đồ án **sửa** so với bản đang chạy ở xưởng |

---

## Bước 1 — Định hình ý tưởng & đánh giá tính khả thi

> Theo khung *"6 bước triển khai dự án phần mềm"* của GVHD. Nội dung khớp thuyết minh M03 đã nộp
> (`M03_Thuyết minh đề tài_QLSX Gia Thái.docx`), bổ sung **chỉ số định lượng** và **đánh giá khả thi 3 góc**.

### 1. Bốn thành tố của ý tưởng

#### 1.1 Mô tả ý tưởng
Ứng dụng web quản lý **sản xuất và kho** cho xưởng của Công ty TNHH Gia Thái (DOCTORLOAN), thay cho Excel và giấy tờ.
Hệ thống trả lời được 3 câu hỏi hằng ngày của xưởng:

1. **Đủ vật tư để sản xuất không?** — tính từ định mức BOM đa cấp, trừ phần vật tư đã "hứa" cho kế hoạch khác.
2. **Lệnh sản xuất đã thật sự xong chưa?** — chỉ xong khi QC kết luận hết hàng làm ra, không phải khi tổ báo đủ số.
3. **Kho còn gì, trị giá bao nhiêu?** — tồn kho tức thời, giá vốn bình quân gia quyền, hàng lỗi tách riêng ở khu cách ly.

**Vấn đề đang gặp** (khảo sát tại xưởng — chi tiết ở `M0-phan-tich-thiet-ke.md` mục 1):

| Vấn đề | Hậu quả |
|---|---|
| Định mức NVL nằm rời rạc trong nhiều file Excel | Không cộng được nhu cầu khi nhiều đơn chạy song song |
| Tồn kho cập nhật trễ | Cùng một lượng vật tư bị hứa cho nhiều kế hoạch — tới lúc xuất mới biết thiếu |
| Hàng lỗi trả lại nhập chung với hàng tốt | Không biết lô nào lỗi, xuất nhầm hàng lỗi cho tổ khác |
| Phiếu nhập không ghi đơn giá | Không tính được giá trị tồn kho, giá thành |
| QC tách rời lệnh sản xuất | Làm 30, QC đạt 25, sổ sách vẫn ghi xong 30 |

#### 1.2 Mục tiêu chung
Số hoá toàn bộ quy trình **kế hoạch → sản xuất → kiểm tra chất lượng → kho** trên **một nguồn dữ liệu duy nhất**,
có ràng buộc toàn vẹn ở cơ sở dữ liệu, để số liệu sản xuất và kho luôn khớp nhau và truy vết được tới từng phiếu.

#### 1.3 Mục tiêu chi tiết
1. Khảo sát, phân tích quy trình thực tế; đặc tả bằng **User Story + tiêu chí chấp nhận** (Bước 3).
2. Thiết kế **CSDL quan hệ chuẩn hoá trên SQL Server**: khoá ngoại, ràng buộc CHECK, giao dịch (transaction).
3. Cài đặt 2 thuật toán nghiệp vụ cốt lõi:
   - **Bóc tách nhu cầu vật tư (MRP)** theo BOM đa cấp, có hao hụt, theo **tồn khả dụng** (tồn − đã cam kết);
   - **Giá vốn bình quân gia quyền liên hoàn** cho mọi biến động kho.
4. Khép kín vòng **lệnh sản xuất ↔ nghiệm thu QC**, và vòng **hàng lỗi trả lại → cách ly → QC → xuất bù**.
5. Phân quyền **4 vai trò** kiểm ở **backend** (không chỉ ẩn menu).

#### 1.4 Kết quả mong đợi (đo được)

| # | Chỉ số | Mục tiêu | Cách đo (ở M8) |
|---|---|---|---|
| K1 | Chức năng | **31 user story / 155 AC** đạt *(sau import Excel + kiểm kê 16/11; sau bổ sung sửa / xoá 04/11: 28 / 140; sau Q3 — vai trò Tổ trưởng: 26 / 124; ban đầu 23 / 107)*; tối thiểu 2 luồng ưu tiên chạy trọn vẹn (xem Bước 3, câu hỏi mở 4) | Chạy lần lượt từng AC, ghi đạt / không đạt |
| K2 | Đúng số liệu bóc tách | Khớp **100 %** với tính tay trên bộ dữ liệu mẫu (BOM 3 cấp, vật tư dùng chung) | Ca kiểm thử US-QD-02 AC1–AC3 |
| K3 | Đúng giá vốn | Sai lệch **0 đ** so với tính tay; xuất hết tồn → giá trị tồn **= 0** | Ca kiểm thử US-TK-01, TK-02 |
| K4 | Toàn vẹn kho | Với mọi mã hàng: **tồn kho = tồn sau của dòng thẻ kho cuối cùng**; không mã nào tồn âm | Câu SQL đối chiếu chạy trên toàn CSDL |
| K5 | Ràng buộc CSDL | Mọi dữ liệu sai bị CSDL chặn kể cả khi bỏ qua backend | `sql/test_schema.sql` — hiện **52/52** đạt |
| K6 | Hiệu năng | Bóc tách 1 kế hoạch **< 3 giây**; mở danh sách 1.000 phiếu **< 2 giây** | Đo trên dữ liệu thật quy mô dưới đây |
| K7 | Bảo mật | **0** chức năng gọi được bằng vai trò sai (thử thẳng API, bỏ qua giao diện) | Ma trận phân quyền M0 mục 4.1 × từng API |

**Quy mô dữ liệu thật của xưởng** (khảo sát bản đang chạy, 2026-08-24): 830 mã hàng hoá · 480 mã còn tồn ·
379 phiếu nhập mua / 1.180 dòng hàng · khoảng 1.000 phiếu nhập – xuất. → Đây là cỡ dữ liệu để đo K6.

**Sản phẩm bàn giao:** mã nguồn (Git) · script tạo CSDL + dữ liệu mẫu · hồ sơ phân tích 6 bước (`B1`–`B5`, `SRS.md`) ·
báo cáo kiểm thử · hướng dẫn cài đặt · báo cáo tốt nghiệp + slide.

---

### 2. Đánh giá tính khả thi

#### 2.1 Khả thi kỹ thuật — ✅ Cao

| Câu hỏi của GVHD | Đánh giá |
|---|---|
| Công nghệ có đáp ứng bài toán? | Bài toán là **CRUD + giao dịch + truy vấn tổng hợp** — đúng thế mạnh của CSDL quan hệ. BOM đa cấp giải bằng **CTE đệ quy** của SQL Server (đã viết và chạy được: `sql/bom_mrp.sql`). |
| Thư viện, framework đủ tài liệu, ổn định? | Node.js, Express, React, SQL Server, Sequelize đều phổ biến nhiều năm, tài liệu chính thức đầy đủ. |
| Có rủi ro "spike công nghệ" không? | **Đã giảm phần lớn**: nghiệp vụ đã chạy thật trên bản MongoDB của xưởng; schema SQL 24 bảng (23 nghiệp vụ + 1 danh mục mã chứng từ) đã viết, 52/52 ca kiểm thử ràng buộc đạt. |

**Rủi ro kỹ thuật còn lại và cách xử lý:**

| Rủi ro | Mức | Phòng ngừa |
|---|---|---|
| Sequelize kết nối SQL Server: driver mặc định (`tedious`) không hỗ trợ đăng nhập Windows | Thấp | Tạo login SQL riêng chỉ có quyền trên CSDL đồ án — đúng nguyên tắc quyền tối thiểu |
| Chuyển truy vấn tổng hợp (aggregation MongoDB) sang `JOIN` / `GROUP BY` — nhất là báo cáo NXT | Trung bình | Viết bằng SQL thuần trước, đối chiếu kết quả với bản MongoDB trên cùng dữ liệu |
| SQL Server 2019 bản gốc có lỗi với hàm vô hướng inline | Thấp | Đã gặp và xử lý: khai báo `WITH INLINE = OFF` |
| Transaction lồng nhau khi hoàn tất phiếu sinh nhiều phiếu kho | Trung bình | Một transaction duy nhất cho mỗi thao tác người dùng, kiểm lại hạn mức **bên trong** transaction |

#### 2.2 Khả thi thời gian — ⚠️ Vừa đủ, phải ưu tiên

**Khung thời gian:** 15 tuần (học phần tốt nghiệp, năm học 2025–2026).

| Tuần | Công việc | Trạng thái |
|---|---|---|
| 1 – 2 | Khảo sát, thuyết minh đề tài | ✅ Xong |
| 3 – 4 | Hồ sơ phân tích 6 bước: B1–B5, ERD, schema SQL, `SRS.md` | ✅ Xong (B1–B5, ERD, schema v3, `SRS.md` + system prompt) |
| 5 – 6 | Nền dự án + kết nối SQL + đăng nhập, phân quyền (M1, M2) | ⬜ |
| 7 – 8 | Danh mục + BOM + kế hoạch + bóc tách (M3, M4) | ⬜ |
| 9 – 10 | Lệnh sản xuất + QC + kho, giá vốn, phiếu đề nghị (M5, M6) | ⬜ |
| 11 | Báo cáo NXT, dashboard; **dự phòng** sửa lỗi | ⬜ |
| 12 – 13 | Kiểm thử đối chiếu AC (K1–K7), hoàn thiện giao diện | ⬜ |
| 14 – 15 | Báo cáo tốt nghiệp, slide, luyện phản biện | ⬜ |

- **Dự phòng:** tuần 11 và một phần tuần 12–13 (~15 % tổng thời gian) cho gỡ lỗi và kiểm thử hồi quy.
- **Nếu chậm tiến độ:** cắt theo thứ tự ưu tiên — giữ trọn 2 luồng
  *kế hoạch → lệnh → nghiệm thu QC* và *nhập mua → xuất kho → phiếu đề nghị*; các phần
  *hàng lỗi trả lại*, *dashboard*, *AI (M7)* chuyển thành hướng phát triển.

#### 2.3 Khả thi nguồn lực — ✅ Đủ

| Nguồn lực | Hiện trạng |
|---|---|
| **Nhân lực** | 1 sinh viên (Ngô Quang) làm toàn bộ. Điểm mạnh: **là người trong nghề**, hiểu nghiệp vụ xưởng, đã tự xây và vận hành bản MongoDB. Điểm yếu: một người vừa phân tích, vừa code, vừa kiểm thử → bù bằng khung 6 bước (AC rõ ràng thì kiểm thử nhanh) |
| **Người dùng thật để lấy yêu cầu / nghiệm thu** | Có — Quản đốc, Thủ kho, QC của xưởng Gia Thái |
| **Máy chủ / CSDL** | Máy cá nhân: SQL Server 2019 **Express** (miễn phí), Node.js — **0 đồng**. Không cần thuê máy chủ cho đồ án |
| **Dịch vụ bên thứ ba có phí** | Không có. Hệ thống không phụ thuộc API ngoài (không SMS, không cổng thanh toán, không OCR) |
| **Công cụ AI hỗ trợ lập trình** | Claude Code — dùng ở Bước 6 theo đúng quy trình GVHD: AI viết từng module theo `SRS.md`, **sinh viên kiểm soát kiến trúc và đối chiếu AC** |
| **Hướng dẫn chuyên môn** | GVHD Nguyễn Minh Phúc |

> **Lưu ý trung thực học thuật:** phần lớn mã nguồn có sự hỗ trợ của AI. Sinh viên chịu trách nhiệm
> hiểu và giải thích được mọi quyết định thiết kế — mỗi module sẽ kèm phần *"giải thích để phản biện"* (M9).

### 3. Kết luận
Đề tài **khả thi**: kỹ thuật đã được kiểm chứng một phần (schema + thuật toán chạy được), chi phí bằng 0,
có người dùng thật. Rủi ro chính là **thời gian cho một người** → xử lý bằng thứ tự ưu tiên rõ ràng ở mục 2.2.

---

## Bước 2 — Tác nhân (Actor) & Hành vi (Behavior)

> Theo khung *"6 bước triển khai dự án phần mềm"* của GVHD. Phân quyền lấy từ **code thật** (`backend/routes/*.js`),
> chi tiết từng API ở `M0-phan-tich-thiet-ke.md` mục 4.1. Mỗi hành vi ở đây là nguồn của một hoặc nhiều User Story ở Bước 3.

### 1. Bảng Actor – Behavior

| STT | Actor | Loại | Hành vi chính | Story |
|:-:|---|---|---|---|
| 1 | **Quản trị hệ thống** (`ADMIN`) | Primary | Tạo tài khoản, gán vai trò, khoá / mở khoá tài khoản · **Duyệt / huỷ kế hoạch sản xuất** · Thêm / sửa / xoá hàng hoá, **import giá vốn** từ CSV · Khai báo kho, tổ sản xuất, thông tin công ty · *Được làm mọi việc của các vai trò còn lại* | US-AD-01…05 |
| 2 | **Quản đốc** (`QUAN_DOC`) | Primary | Khai báo **định mức BOM** đa cấp · **Bóc tách** nhu cầu vật tư · Lập, sửa, **gửi duyệt** kế hoạch · **Phát lệnh** sản xuất · Cập nhật **tiến độ** · Lập phiếu đề nghị **xuất NVL** / **trả lại** NVL lỗi | US-QD-01…06 |
| 3 | **Thủ kho** (`THU_KHO`) | Primary | Lập phiếu **nhập mua** (bắt buộc đơn giá) và **xuất kho** · **Duyệt / từ chối / hoàn tất** phiếu đề nghị · Nhận hàng trả lại vào **khu cách ly**, **xuất bù** · Quản lý đối tác · In phiếu A4 | US-TK-01…05 |
| 4 | **Nhân viên QA/QC** (`QA_QC`) | Primary | Kiểm **đầu vào** (toàn bộ / xác suất) · Kiểm **hàng xuất kho** cho sản xuất · **Nghiệm thu lệnh** sản xuất (đạt / sửa lại / huỷ) · **Xử lý hàng trả lại** (đạt / sửa lại / trả NCC / huỷ) | US-QC-01…04 |
| 5 | **Tổ trưởng** (`TO_TRUONG`) *(thêm 02/11 — trả lời Q3)* | Primary | Lập / sửa phiếu đề nghị **xuất NVL**, **trả lại** NVL lỗi, **xuất bù** cho **tổ mình** · Theo dõi phiếu của tổ · Xem **tiến độ** các lệnh của tổ (chỉ xem — **không** báo tiến độ) | US-TT-01…03 |
| — | *Mọi vai trò* | Primary | Đăng nhập, đổi mật khẩu · Xem tồn kho, thẻ kho, báo cáo nhập – xuất – tồn *(trừ tổ trưởng)* | US-CH-01…03 |
| 6 | **Cơ sở dữ liệu SQL Server** | Secondary System | Tự chặn dữ liệu sai bằng **46 khoá ngoại + 51 ràng buộc CHECK** (tồn không âm, tồn sau = tồn trước ± số lượng, phiếu QC gắn lệnh phải là đầu ra…) · **Huỷ toàn bộ** (rollback) khi một bước trong giao dịch kho thất bại | (ràng buộc trong mọi story ghi kho) |
| 7 | **Dịch vụ AI** *(chỉ khi làm M7)* | Secondary System | Nhận câu hỏi tra cứu tồn kho / gợi ý đặt mua, trả lời dựa trên dữ liệu hệ thống cung cấp | — (ngoài phạm vi chính) |

**Về tác nhân hệ thống (Secondary):** hệ thống **không phụ thuộc dịch vụ bên thứ ba** nào — không gửi SMS / email OTP
(tài khoản do Quản trị cấp, không tự đăng ký), không cổng thanh toán, không OCR. SQL Server được liệt kê là tác nhân
hệ thống vì nó **chủ động từ chối** dữ liệu sai bằng ràng buộc riêng, độc lập với backend — lớp bảo vệ thứ hai.

### 2. Người liên quan không trực tiếp dùng hệ thống (Offstage)

Không phải Actor (không đăng nhập), nhưng dữ liệu của họ đi qua hệ thống — cần biết để không bỏ sót luồng:

| Người liên quan | Liên quan thế nào | Ai nhập thay |
|---|---|---|
| **Công nhân tổ sản xuất** | Nhận lệnh, làm hàng, phát hiện NVL lỗi | Tổ trưởng lập phiếu đề nghị / trả lại (từ 02/11 có tài khoản — Q3); Quản đốc nhập tiến độ |
| **Nhà cung cấp** | Bán NVL, nhận lại hàng lỗi | Thủ kho (phiếu nhập mua), QC (chọn NCC khi trả hàng) |
| **Kế toán** | Cung cấp đơn giá để khởi tạo giá vốn | Quản trị import file CSV |
| **Ban giám đốc** | Xem báo cáo, giá trị tồn kho | Quản trị / Thủ kho xuất báo cáo |

### 3. Phân định quyền: việc gì bắt buộc phải là Quản trị?

Nguyên tắc: **người lập không tự duyệt** — mọi việc làm thay đổi cam kết hoặc dữ liệu nền phải qua người khác.

| Hành vi | Ai được làm | Vì sao không để người thường làm |
|---|---|---|
| Tạo / khoá tài khoản, gán vai trò | **Chỉ Quản trị** | Gán vai trò = cấp quyền; tự cấp quyền là lỗ hổng |
| Duyệt kế hoạch sản xuất | **Chỉ Quản trị** | Duyệt = giữ chỗ vật tư; Quản đốc lập rồi tự duyệt thì mất kiểm soát *(bản đang chạy có lỗ hổng này — Bước 3, khác biệt #1)* |
| Thêm / sửa / xoá hàng hoá, import giá vốn | **Chỉ Quản trị** | Danh mục và giá vốn dùng chung cho mọi phiếu, BOM, báo cáo |
| Xoá BOM, xoá lệnh sản xuất | **Chỉ Quản trị** | Xoá làm mất căn cứ tính nhu cầu / truy vết |
| Khai báo kho, tổ sản xuất, cấu hình công ty | **Chỉ Quản trị** | Dữ liệu nền |
| Duyệt / từ chối / **hoàn tất** phiếu đề nghị | Thủ kho, Quản trị | Hoàn tất = trừ / cộng kho thật; người lập phiếu (Quản đốc) không tự xuất cho mình *(bản đang chạy chưa chặn ở backend — khác biệt #2)* |
| Nhập / xuất kho trực tiếp | Thủ kho, Quản trị | Người giữ kho chịu trách nhiệm số lượng |
| Kết luận QC | QA/QC, Quản trị | QC độc lập với người sản xuất |
| Lập BOM, kế hoạch, phát lệnh, tiến độ | Quản đốc, Quản trị | Nghiệp vụ của người điều hành sản xuất. Tổ trưởng **chỉ xem** tiến độ tổ mình — số đã làm do Quản đốc xác nhận (SV chốt) |
| Lập phiếu đề nghị xuất NVL / trả lại | Quản đốc, Thủ kho, Quản trị, **Tổ trưởng (chỉ tổ mình)** | Tổ trưởng biết tổ cần gì, hàng nào lỗi; nhưng chỉ lập — duyệt và xuất vẫn là Thủ kho |
| Xem tồn kho, báo cáo, danh mục | 4 vai trò văn phòng | Chỉ đọc. Tổ trưởng không xem — chỉ thấy dữ liệu của tổ mình |

> Quyền được kiểm ở **backend** cho mọi API (sai vai trò → 403), giao diện chỉ ẩn menu cho gọn —
> ẩn menu **không** phải là bảo mật. Đây là tiêu chí K7 ở Bước 1.

---

## Bước 3 — User Stories & Acceptance Criteria

> Theo khung *"6 bước triển khai dự án phần mềm"* của GVHD: mỗi tác nhân **3–5 story**, mỗi story **100% có AC**
> dạng **Given – When – Then**, tối thiểu 1 luồng chuẩn (happy) + 1 luồng lỗi (error).
>
> **Trạng thái:** ✅ Đủ 4 tác nhân + nhóm story dùng chung — chờ GVHD duyệt.

### Quy ước

- **Mã story:** `US-<nhóm>-<số>` — `CH` dùng chung mọi tác nhân, `AD` Quản trị, `QD` Quản đốc, `TK` Thủ kho, `QC` QA/QC,
  `TT` Tổ trưởng *(thêm 02/11/2026 — trả lời câu hỏi mở 3)*.
- **Truy vết:** mỗi story ghi use case (bảng 4.2 trong `M0-phan-tich-thiet-ke.md`) và API → để Bước 5 (I-P-O) và kiểm thử đối chiếu được.
- **Nguồn AC:** lấy từ code đang chạy thật (`backend/controllers`, `validators`, `routes`, `utils`), câu thông báo lỗi giữ nguyên văn.
- **🔧 Khác bản đang chạy:** AC đánh dấu này là hành vi **bản đồ án sẽ sửa cho đúng** — bản MongoDB hiện tại chưa làm
  hoặc làm sai. Gom ở mục *"Khác biệt so với bản đang chạy"* cuối file để trình bày khi bảo vệ.
- **403 / 401:** gọi API khi chưa đăng nhập → 401; đăng nhập nhưng sai vai trò → 403
  *"Quyền truy cập bị từ chối. Chỉ vai trò … mới được phép."* Áp dụng cho **mọi** story, không nhắc lại từng chỗ.

### Tổng hợp

| Tác nhân | Story riêng | + Dùng chung | Tổng | Số AC |
|---|:-:|:-:|:-:|:-:|
| Quản trị (`ADMIN`) | 7 | 3 | 10 | 32 + 12 |
| Quản đốc (`QUAN_DOC`) | 7 | 3 | 10 | 43 + 12 |
| Thủ kho (`THU_KHO`) | 6 | 3 | 9 | 30 + 12 |
| QA/QC (`QA_QC`) | 5 | 3 | 8 | 23 + 12 |
| Tổ trưởng (`TO_TRUONG`) | 3 | 2 | 5 | 15 + 8 |
| **Cộng (không đếm trùng)** | **28** | **3** | **31** | **155** (68 happy · 87 error) |

> Kiểm tra tự động: cả 31 story đều có ≥ 1 AC happy **và** ≥ 1 AC error (đúng yêu cầu "100% đầy đủ AC").
>
> *04/11/2026 — bổ sung sửa / xoá theo yêu cầu SV:* US-AD-06 (huỷ phiếu kho bằng phiếu đảo), US-QC-05 (nháp / sửa / xoá phiếu QC),
> US-QD-04 AC5–AC7 (sửa lệnh), US-QD-06 AC7–AC9 (xoá phiếu đề nghị chờ duyệt) — +2 story, +16 AC.

> Quản trị được làm mọi chức năng của các vai trò khác; bảng chỉ đếm story **riêng** của từng vai trò.
> Tổ trưởng chỉ dùng chung US-CH-01, CH-02 — **không** xem tồn kho / báo cáo (US-CH-03).

---

### Nhóm dùng chung (mọi tác nhân)

> US-CH-03 (tồn kho, báo cáo) chỉ áp dụng cho 4 vai trò văn phòng — tổ trưởng chỉ thấy dữ liệu của tổ mình (US-TT-02 AC4).

#### US-CH-01 · Đăng nhập
*Use case: UC01 · API: `POST /api/auth/login`*

> **Là** nhân viên của xưởng, **tôi muốn** đăng nhập bằng email và mật khẩu,
> **để** chỉ thấy và chỉ làm được đúng những chức năng của vai trò mình.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** tài khoản *thukho@giathai.vn* đang *Hoạt động*; **When** nhập đúng email + mật khẩu, bấm **Đăng nhập**; **Then** hệ thống cấp token phiên làm việc, chuyển vào trang chính, thanh menu chỉ hiện các mục của vai trò *Thủ kho*. |
| AC2 | Error | **Given** màn hình đăng nhập; **When** nhập sai mật khẩu **hoặc** email không tồn tại; **Then** cùng một thông báo *"Email hoặc mật khẩu không hợp lệ"* — không tiết lộ email có tồn tại hay không. |
| AC3 | Error | **Given** tài khoản đã bị Quản trị khoá; **When** nhập đúng email + mật khẩu; **Then** từ chối: *"Tài khoản của bạn đã bị khóa"*. |
| AC4 | Error | **Given** cùng một máy gửi quá 100 lần đăng nhập trong 15 phút; **When** gửi lần tiếp theo; **Then** hệ thống tạm chặn, báo *"Đăng nhập quá nhiều lần, vui lòng thử lại sau."* 🔧 *(bản đang chạy ghi không dấu)*. |
| AC5 | Error | **Given** người dùng đang trong phiên làm việc, token hết hạn hoặc tài khoản vừa bị khoá; **When** thao tác bất kỳ gọi tới máy chủ; **Then** máy chủ trả 401, giao diện **tự đăng xuất** và đưa về trang đăng nhập (không để trang trắng). |

#### US-CH-02 · Đổi mật khẩu và cập nhật họ tên
*Use case: UC01 · API: `PUT /api/auth/doi-mat-khau`, `PUT /api/auth/profile`*

> **Là** nhân viên, **tôi muốn** tự đổi mật khẩu của mình,
> **để** không phải dùng mãi mật khẩu do Quản trị cấp ban đầu.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** đã đăng nhập; **When** nhập đúng mật khẩu cũ và mật khẩu mới ≥ 6 ký tự; **Then** báo *"Đổi mật khẩu thành công"*, mật khẩu mới được **băm bcrypt** trước khi lưu. |
| AC2 | Error | **Given** đã đăng nhập; **When** mật khẩu cũ sai; **Then** báo *"Mật khẩu cũ không đúng"*, không đổi. |
| AC3 | Error | **Given** đã đăng nhập; **When** mật khẩu mới < 6 ký tự, hoặc để trống ô nào; **Then** báo *"Mật khẩu mới phải có ít nhất 6 ký tự"* / *"Vui lòng nhập mật khẩu cũ và mật khẩu mới"*. |

#### US-CH-03 · Tra cứu tồn kho, thẻ kho và báo cáo nhập – xuất – tồn
*Use case: UC14 · API: `GET /api/tonkho`, `GET /api/tonkho/lichsu`, `GET /api/tonkho/baocao`*

> **Là** nhân viên bất kỳ, **tôi muốn** xem tồn kho hiện tại, lịch sử biến động của từng mã và báo cáo nhập – xuất – tồn theo kỳ,
> **để** trả lời ngay câu "còn bao nhiêu, đi đâu rồi" mà không phải hỏi thủ kho.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** mã *VT-001* có 4 giao dịch trong tháng; **When** mở thẻ kho của *VT-001*; **Then** hiện đủ 4 dòng theo thời gian, mỗi dòng có tồn trước, số giao dịch, tồn sau, phiếu tham chiếu, người thực hiện — **tồn sau dòng trước = tồn trước dòng sau**. |
| AC2 | Happy | **Given** kỳ 01/09 – 30/09; **When** xem báo cáo NXT; **Then** mỗi mã có tồn đầu + nhập − xuất = tồn cuối; **hàng ở khu cách ly không bị tính vào** tồn đầu / cuối kỳ. |
| AC3 | Happy | **Given** mã có hàng cách ly; **When** xem tồn kho; **Then** hiện tách **tồn thường** (xuất được) và **tồn cách ly** (không xuất được). |
| AC4 | Error 🔧 | **Given** màn hình báo cáo; **When** chọn *từ ngày* sau *đến ngày*, hoặc ngày sai định dạng; **Then** báo *"Khoảng thời gian không hợp lệ"*, không chạy truy vấn. |

---

### Tác nhân: Quản trị hệ thống (`ADMIN`)

#### US-AD-01 · Tạo tài khoản và gán vai trò
*Use case: UC02 · API: `POST /api/auth/register`, `PUT /api/auth/users/:id`, `GET /api/auth/users`*

> **Là** Quản trị, **tôi muốn** tạo tài khoản cho từng nhân viên và gán đúng một vai trò,
> **để** mỗi người chỉ làm được phần việc của mình (xưởng không cho tự đăng ký).

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** email *qc2@giathai.vn* chưa có trong hệ thống; **When** Quản trị nhập họ tên, email, mật khẩu ban đầu ≥ 6 ký tự, chọn vai trò *QA/QC*, bấm **Tạo**; **Then** tài khoản được tạo trạng thái *Hoạt động*, mật khẩu lưu dạng băm, danh sách tài khoản **không bao giờ** trả về mật khẩu. |
| AC2 | Error | **Given** email đã có người dùng; **When** tạo tài khoản trùng email; **Then** báo *"Email đã tồn tại"*. |
| AC3 | Error | **Given** form tạo tài khoản; **When** email sai định dạng, họ tên trống hoặc mật khẩu < 6 ký tự; **Then** báo lỗi dữ liệu, không tạo. |
| AC4 | Error | **Given** người đăng nhập là *Thủ kho*; **When** gọi chức năng tạo tài khoản; **Then** 403 *"Chỉ Admin mới có quyền thực hiện hành động này"*. |
| AC5 | Happy | **Given** tổ *Composite* đang dùng; **When** Quản trị tạo tài khoản vai trò *Tổ trưởng* và chọn tổ *Composite*; **Then** tài khoản gắn với tổ đó, đăng nhập thấy tên tổ trên đầu trang và chỉ có menu *Tiến độ tổ*, *Phiếu đề nghị*; tổ đang có tổ trưởng thì không xoá được (*"… đang được sử dụng (1 tài khoản tổ trưởng) …"*). |
| AC6 | Error | **Given** form tài khoản; **When** chọn vai trò *Tổ trưởng* mà không chọn tổ (tạo mới hoặc đổi vai trò); **Then** báo *"Tài khoản tổ trưởng phải chọn tổ sản xuất"*, không lưu. Vai trò khác gửi kèm tổ → không gắn; đổi tổ trưởng sang vai trò khác → tự bỏ gắn tổ. |

#### US-AD-02 · Khoá / mở khoá tài khoản
*Use case: UC02 · API: `PUT /api/auth/users/:id/status`*

> **Là** Quản trị, **tôi muốn** khoá ngay tài khoản của nhân viên nghỉ việc,
> **để** người đó không còn truy cập dữ liệu xưởng — nhưng vẫn giữ lịch sử họ đã làm.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** tài khoản *A* đang *Hoạt động*; **When** Quản trị bấm **Khoá**; **Then** báo *"Đã Khóa tài khoản thành công"*; từ request kế tiếp, mọi thao tác của *A* đều bị từ chối 401 (kể cả token cũ chưa hết hạn), các phiếu *A* đã lập vẫn giữ nguyên tên người lập. |
| AC2 | Happy | **Given** *A* đang bị khoá; **When** bấm **Mở khoá**; **Then** *A* đăng nhập lại được bình thường. |
| AC3 | Error | **Given** Quản trị đang đăng nhập; **When** tự khoá tài khoản của chính mình; **Then** từ chối: *"Bạn không thể tự khóa tài khoản của chính mình"* (tránh khoá mất quản trị viên cuối cùng). |

#### US-AD-03 · Duyệt / từ chối kế hoạch sản xuất
*Use case: UC08 · API: `PATCH /api/khsx/:id/status`*

> **Là** Quản trị, **tôi muốn** xem nhu cầu vật tư của kế hoạch rồi duyệt hoặc từ chối,
> **để** chỉ kế hoạch được chấp thuận mới giữ chỗ vật tư và được phát lệnh.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** kế hoạch `KHSX-012` *Chờ duyệt*; **When** Quản trị bấm **Duyệt**; **Then** trạng thái *Đã duyệt*, ghi người duyệt + ngày duyệt; vật tư của kế hoạch tiếp tục bị giữ chỗ khi các kế hoạch sau bóc tách. |
| AC2 | Happy | **Given** kế hoạch *Chờ duyệt*; **When** Quản trị bấm **Huỷ**; **Then** trạng thái *Đã huỷ* và vật tư **thôi bị giữ chỗ** ngay (kế hoạch khác bóc tách lại sẽ thấy tồn khả dụng tăng). |
| AC3 | Error | **Given** người đăng nhập là *Quản đốc*; **When** gọi chức năng duyệt (kể cả gọi thẳng API); **Then** 403. |
| AC4 | Error 🔧 | **Given** kế hoạch đã *Hoàn thành* hoặc *Đã huỷ*; **When** Quản trị đổi sang *Đã duyệt*; **Then** từ chối: *"Không chuyển được từ trạng thái Hoàn thành sang Đã duyệt"* — chỉ cho đi theo sơ đồ trạng thái. |

#### US-AD-04 · Quản lý hàng hoá và nhập giá vốn định mức
*Use case: UC04 · API: `POST/PUT/DELETE /api/hanghoa`, `POST /api/hanghoa/import-gia`*

> **Là** Quản trị, **tôi muốn** quản lý danh mục hàng hoá và nhập giá vốn định mức hàng loạt từ file CSV,
> **để** mọi phiếu, BOM, báo giá đều dùng chung một danh mục chuẩn.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** mã *VT-999* chưa có; **When** Quản trị nhập mã, tên, loại (Vật tư / Bán thành phẩm / Thành phẩm), ĐVT (Cái / Bộ / Met / Khác…), bấm **Lưu**; **Then** hàng hoá được tạo. |
| AC2 | Happy | **Given** file CSV 480 dòng `maHangHoa, giaVon`, trong đó 3 mã không tồn tại; **When** chọn **Import giá vốn**; **Then** báo *"Đã cập nhật 477 mã hàng."* và liệt kê 3 mã không tìm thấy. |
| AC3 | Error | **Given** mã *VT-001* đã có; **When** tạo hàng hoá mới mã *VT-001*; **Then** báo *"Mã hàng hoá đã tồn tại"*. |
| AC4 | Error | **Given** *VT-001* đang nằm trong một BOM, hoặc đang còn tồn kho; **When** bấm **Xoá**; **Then** từ chối: *"Không thể xóa: hàng hoá đang được dùng trong BOM"* / *"Không thể xóa: hàng hoá đang có tồn kho. Hãy xuất hết tồn kho trước."* |
| AC5 | Error 🔧 | **Given** file CSV có dòng giá âm hoặc chữ (*"abc"*); **When** import; **Then** các dòng đó được **liệt kê là lỗi** kèm số dòng — không âm thầm bỏ qua; file có dấu phẩy trong ngoặc kép vẫn đọc đúng cột. |

#### US-AD-05 · Cấu hình danh mục kho, tổ sản xuất và thông tin công ty
*Use case: UC03 · API: `/api/kho`, `/api/tosanxuat`, `PUT /api/cauhinh`*

> **Là** Quản trị, **tôi muốn** tự khai báo danh sách kho, tổ sản xuất và thông tin công ty,
> **để** các ô chọn trên phiếu và phần đầu phiếu in luôn đúng, không phải nhờ lập trình viên sửa code.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** chưa có kho *KHO-TP*; **When** Quản trị thêm kho *KHO-TP – Kho Thành Phẩm*; **Then** kho này xuất hiện ngay trong ô chọn *Kho xuất / Kho nhập* của phiếu đề nghị. |
| AC2 | Happy | **Given** công ty đổi địa chỉ; **When** Quản trị sửa thông tin công ty và lưu; **Then** mọi phiếu in sau đó dùng địa chỉ mới ở phần đầu phiếu. |
| AC3 | Error | **Given** mã kho / mã tổ đã có; **When** tạo trùng; **Then** báo *"Mã kho đã tồn tại"* / *"Mã tổ đã tồn tại"*. |
| AC4 | Error 🔧 | **Given** kho *KHO-TP* đã có phiếu dùng tới; **When** Quản trị bấm **Xoá**; **Then** từ chối và gợi ý **ngừng sử dụng** thay vì xoá (giữ lịch sử phiếu cũ). |

#### US-AD-06 · Huỷ phiếu kho lập sai bằng phiếu đảo
*Use case: UC11 · API: `POST /api/phieunhapxuat/:id/huy` · thêm 04/11/2026 (schema v7)*

> **Là** Quản trị, **tôi muốn** huỷ một phiếu nhập / xuất kho lập sai bằng cách sinh **phiếu đảo** ngược lại đúng số lượng và đơn giá,
> **để** sửa sai mà sổ kho vẫn đủ dấu vết — không xoá hay sửa phiếu đã ghi sổ, tồn kho và giá vốn vẫn khớp thẻ kho.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** *VT-001* tồn 100 cái, giá 10.000 đ; Thủ kho nhập mua thêm 50 cái nhưng gõ sai giá 13.000 đ (tồn 150, bình quân 11.000 đ); **When** Quản trị bấm **Huỷ phiếu**, ghi lý do *Nhập sai đơn giá*; **Then** hệ thống sinh phiếu *Xuất đảo* `PX-xxxx` 50 cái × **13.000 đ** (đúng giá đã nhập) trong một transaction; tồn về **100**, giá trị **1.000.000 đ**, bình quân **10.000 đ** — y như chưa có phiếu sai; danh sách hiện nhãn *Đã huỷ → PX-xxxx* ở phiếu gốc. |
| AC2 | Happy | **Given** phiếu xuất 30 cái theo giá vốn 10.000 đ lập nhầm mã; **When** Quản trị huỷ phiếu đó; **Then** hệ thống sinh phiếu *Nhập đảo* `PN-xxxx` 30 cái × **10.000 đ** (đúng giá vốn lúc xuất) — giá trị quay về kho đúng 300.000 đ, phiếu nhập lập sau phiếu xuất không cản việc huỷ. |
| AC3 | Error | **Given** phiếu đã huỷ bằng `PX-0012`; **When** huỷ lần nữa; **Then** báo *"Phiếu PN-0005 đã được huỷ bằng phiếu PX-0012"*, không sinh thêm phiếu (CSDL chặn lần nữa bằng chỉ mục duy nhất). |
| AC4 | Error | **Given** sau phiếu nhập `PN-0005` đã có phiếu xuất `PX-0013` của cùng mặt hàng; **When** huỷ `PN-0005`; **Then** báo *"[VT-001] …: đã có phiếu xuất PX-0013 sau phiếu PN-0005 — giá vốn của lần xuất đó đã tính cả phiếu này, huỷ sẽ làm sai giá vốn. Hãy lập phiếu điều chỉnh"*, kho không đổi. |
| AC5 | Error | **Given** màn hình huỷ phiếu; **When** để trống lý do; **Then** báo *"Phải ghi lý do huỷ phiếu"*. |
| AC6 | Error | **Given** phiếu kho do hoàn tất phiếu đề nghị `PDNX-0015` sinh ra; **When** huỷ phiếu đó; **Then** báo *"Phiếu PX-0014 sinh từ phiếu đề nghị PDNX-0015 — không huỷ ở đây; hãy lập phiếu đề nghị trả lại / nhập lại"* (giữ đúng hạn mức trả lại của phiếu đề nghị). |

---

#### US-AD-07 · Nạp danh mục hàng hoá từ file Excel
*Use case: UC04 · API: `POST /api/hanghoa/import` · thêm 16/11/2026*

> **Là** Quản trị, **tôi muốn** nạp cả danh mục hàng hoá từ một file Excel, **để** không phải gõ tay hàng trăm mã khi khởi tạo hoặc
> cập nhật hàng loạt — và nếu file có chỗ sai thì biết rõ sai ở dòng nào trước khi dữ liệu bị ghi dở dang.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** file mẫu `.xlsx` có 4 dòng mã chưa tồn tại, cột *Loại* ghi tiếng Việt (*Thành phẩm*, *BTP*, *vật tư*), cột *Tổ sản xuất* ghi mã hoặc tên tổ; **When** Quản trị chọn file và bấm **Nạp**; **Then** hệ thống thêm đủ 4 mã, đổi *Loại* về đúng mã loại, gắn đúng tổ, báo *"Đã thêm 4 mã mới, cập nhật 0 mã."*. |
| AC2 | Happy | **Given** mã *VT-001* đã có, tồn tối thiểu 20; **When** nạp file có dòng `vt-001` (viết thường) chỉ điền tên mới và giá vốn 32.500; **Then** cập nhật tên + giá vốn của *VT-001*, **ô để trống giữ giá trị cũ** (ĐVT, tồn tối thiểu), không sinh mã trùng. |
| AC3 | Error | **Given** file 6 dòng, trong đó 5 dòng sai (thiếu tên, loại không hợp lệ, mã lặp lại, giá vốn ghi `15.000`, tổ không có); **When** nạp; **Then** báo *"File có 5 dòng lỗi — chưa ghi dòng nào. Hãy sửa file rồi nạp lại."* kèm bảng **số dòng – mã – lý do**; dòng đúng duy nhất **cũng không được ghi**. |
| AC4 | Error | **Given** file chỉ có dòng tiêu đề; **When** nạp; **Then** báo *"File không có dòng dữ liệu nào"*. Thủ kho gọi thẳng API → **403**. |

---

### Tác nhân: Quản đốc (`QUAN_DOC`)

#### US-QD-01 · Khai báo định mức vật tư (BOM) đa cấp
*Use case: UC06 · API: `POST /api/bom`*

> **Là** Quản đốc, **tôi muốn** khai báo mỗi thành phẩm / bán thành phẩm cần những vật tư nào, bao nhiêu, hao hụt bao nhiêu %,
> **để** hệ thống tự tính được nhu cầu vật tư khi lập kế hoạch thay vì tra file Excel.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** thành phẩm *Lưng ghế A* chưa có BOM; **When** Quản đốc chọn *Lưng ghế A*, thêm 2 dòng vật tư (số lượng > 0, hao hụt 0–100 %) rồi bấm **Lưu**; **Then** hệ thống tạo BOM trạng thái *Đang sử dụng* và báo lưu thành công. |
| AC2 | Happy | **Given** *Lưng ghế A* đã có BOM; **When** Quản đốc sửa danh sách vật tư và bấm **Lưu**; **Then** BOM cũ được **thay thế** (mỗi sản phẩm chỉ có một BOM đang dùng), không sinh BOM thứ hai. |
| AC3 | Error | **Given** Quản đốc ở màn hình BOM; **When** chọn một mặt hàng loại *Vật tư* làm sản phẩm; **Then** hệ thống từ chối với thông báo *"Sản phẩm không hợp lệ (phải là Thành phẩm hoặc Bán thành phẩm)"*, không lưu gì. |
| AC4 | Error | **Given** đang nhập dòng vật tư; **When** nhập số lượng ≤ 0, hoặc hao hụt < 0 / > 100, hoặc không có dòng nào; **Then** hệ thống báo lỗi dữ liệu và không lưu. |
| AC5 | Error 🔧 | **Given** *Bán thành phẩm B* là thành phần của *Lưng ghế A*; **When** Quản đốc khai báo BOM của *B* có chứa *A* (hoặc chứa chính *B*); **Then** hệ thống từ chối và chỉ rõ đường vòng, bắt đầu từ sản phẩm đang lưu: *"Định mức tạo vòng lặp: B → A → B"*. |

#### US-QD-02 · Bóc tách nhu cầu vật tư theo tồn khả dụng
*Use case: UC07 · API: `POST /api/khsx/boc-tach`*

> **Là** Quản đốc, **tôi muốn** nhập thành phẩm và số lượng định sản xuất để hệ thống tính ra tổng vật tư cần, tồn còn dùng được và lượng phải mua thêm,
> **để** biết trước có đủ vật tư hay không, kể cả khi nhiều kế hoạch chạy song song cùng dùng chung vật tư.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** vật tư *Vải simili* tồn kho 100 m, và một kế hoạch khác đang chờ duyệt / đã duyệt đã giữ chỗ 60 m; **When** Quản đốc chọn thành phẩm cần tổng 70 m vải và bấm **Bóc tách**; **Then** dòng *Vải simili* hiển thị: cần **70** · tồn **100** · đã cam kết **60** · khả dụng **40** · cần mua **30**. |
| AC2 | Happy | **Given** BOM có 2 cấp (thành phẩm → bán thành phẩm → NVL); **When** chọn chế độ *Chỉ cấp 1*; **Then** bảng chỉ dừng ở bán thành phẩm. **When** chọn *Nổ hết*; **Then** bảng đi tới NVL gốc, vật tư dùng chung ở nhiều nhánh được **cộng dồn** thành một dòng. |
| AC3 | Happy | **Given** 3 thành phẩm khác nhau, mỗi cái cần 0,4 m vải và 0,4 cái nẹp; **When** bóc tách; **Then** vải = **1,2 m** (ĐVT đo lường giữ số lẻ), nẹp = **2 cái** (ĐVT đếm làm tròn **lên một lần ở cuối**, không phải 3). |
| AC4 | Happy | **Given** kết quả có cả dòng đủ và dòng thiếu; **When** bảng hiển thị; **Then** các dòng **thiếu nhiều nhất xếp lên đầu**. |
| AC5 | Error | **Given** Quản đốc chưa chọn thành phẩm nào; **When** bấm **Bóc tách**; **Then** hệ thống báo *"Vui lòng chọn ít nhất một thành phẩm để sản xuất"*. Số lượng không phải số nguyên dương → báo lỗi dữ liệu. |
| AC6 | Error | **Given** dữ liệu BOM cũ lỡ có vòng lặp (A → B → A); **When** bóc tách; **Then** hệ thống **dừng nhánh lặp**, vẫn trả kết quả các nhánh còn lại, ghi cảnh báo vào log — không treo máy chủ. |

#### US-QD-03 · Lưu và gửi duyệt kế hoạch sản xuất
*Use case: UC07 · API: `POST /api/khsx`, `PUT /api/khsx/:id`, `DELETE /api/khsx/:id`*

> **Là** Quản đốc, **tôi muốn** lưu nháp rồi gửi kế hoạch sản xuất cho Quản trị duyệt,
> **để** vật tư của kế hoạch được giữ chỗ, không bị kế hoạch khác "hứa" trùng.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** đã bóc tách xong; **When** Quản đốc chọn tổ sản xuất và bấm **Gửi duyệt**; **Then** hệ thống cấp mã tự động `KHSX-xxx`, trạng thái *Chờ duyệt*, và **tự bóc tách lại cả hai cấp** ở máy chủ để làm số giữ chỗ (không dùng bảng do trình duyệt gửi lên). |
| AC2 | Happy | **Given** kế hoạch đang *Đang lập* hoặc *Chờ duyệt*; **When** Quản đốc sửa số lượng rồi lưu; **Then** nhu cầu vật tư được tính lại theo số mới. |
| AC3 | Error | **Given** đã bóc tách; **When** bấm lưu mà chưa chọn tổ sản xuất; **Then** báo *"Vui lòng chọn tổ sản xuất"*, không lưu. |
| AC4 | Error | **Given** kế hoạch đã *Đã duyệt* hoặc *Hoàn thành*; **When** Quản đốc sửa hoặc xoá; **Then** từ chối: *"Không thể sửa kế hoạch đã duyệt hoặc hoàn thành"* / *"Không thể xóa kế hoạch đã duyệt hoặc hoàn thành"*. |
| AC5 | Error 🔧 | **Given** Quản đốc đăng nhập; **When** gửi kế hoạch với trạng thái *Đã duyệt* (qua lưu mới hoặc sửa — kể cả gọi thẳng API, bỏ qua giao diện); **Then** hệ thống từ chối **403**: chỉ Quản trị được duyệt. |
| AC6 | Error 🔧 | **Given** đã từng xoá một kế hoạch; **When** lập kế hoạch mới; **Then** mã mới **không trùng** mã đã cấp, lưu thành công. |

#### US-QD-04 · Phát lệnh và sửa lệnh sản xuất
*Use case: UC09 · API: `POST /api/lenhsx`, `PUT /api/lenhsx/:id` (sửa — thêm 04/11/2026)*

> **Là** Quản đốc, **tôi muốn** phát lệnh sản xuất cho tổ từ kế hoạch đã duyệt, và sửa lệnh khi tổ chưa bắt đầu làm,
> **để** tổ sản xuất biết phải làm gì, bao nhiêu, hạn khi nào — đổi hạn hay đổi tổ không phải xoá lệnh phát lại.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** kế hoạch `KHSX-012` đã được duyệt; **When** Quản đốc chọn kế hoạch, tổ sản xuất, ngày yêu cầu và bấm **Phát lệnh**; **Then** hệ thống tạo lệnh `LS-xxxx` trạng thái *Chưa thực hiện*, sản phẩm và số lượng lấy theo kế hoạch, ghi người phát lệnh. |
| AC2 | Happy | **Given** đơn gấp không qua kế hoạch; **When** Quản đốc tự nhập sản phẩm + số lượng và phát lệnh; **Then** lệnh được tạo, không gắn kế hoạch. |
| AC3 | Error | **Given** màn hình phát lệnh; **When** bấm **Phát lệnh** mà chưa có sản phẩm nào; **Then** báo *"Cần có ít nhất một sản phẩm"*. |
| AC4 | Error 🔧 | **Given** kế hoạch còn *Đang lập* / *Chờ duyệt*; **When** Quản đốc phát lệnh từ kế hoạch đó; **Then** từ chối: *"Chỉ phát lệnh từ kế hoạch đã duyệt"*. |
| AC5 | Happy | **Given** lệnh `LS-0021` phát từ kế hoạch, *Chưa thực hiện*; **When** Quản đốc bấm **Sửa**, đổi ngày yêu cầu, tổ, ghi chú và lưu; **Then** lệnh được cập nhật; sản phẩm và số lượng **giữ đúng theo kế hoạch** (gửi danh sách sản phẩm khác bị từ chối). |
| AC6 | Happy | **Given** lệnh độc lập (đơn gấp) *Chưa thực hiện*, chưa có phiếu QC; **When** đổi sản phẩm / số lượng; **Then** dòng sản phẩm được thay toàn bộ, số đã làm = 0. |
| AC7 | Error | **Given** lệnh đã báo tiến độ (*Đang thực hiện*); **When** sửa lệnh; **Then** báo *"Lệnh LS-0021 đã bắt đầu thực hiện — chỉ sửa được lệnh chưa thực hiện"*, lệnh không đổi. |

#### US-QD-05 · Cập nhật tiến độ sản xuất
*Use case: UC09 · API: `PATCH /api/lenhsx/:id/tiendo`, `PATCH /api/lenhsx/:id/trangthai`*

> **Là** Quản đốc, **tôi muốn** ghi số lượng tổ đã làm được của từng lệnh,
> **để** theo dõi tiến độ và báo cho QC biết khi nào có hàng để nghiệm thu.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** lệnh yêu cầu 30 cái, trạng thái *Chưa thực hiện*; **When** Quản đốc nhập đã làm 12; **Then** lệnh chuyển *Đang thực hiện*. |
| AC2 | Happy | **Given** lệnh đang thực hiện; **When** nhập đã làm đủ 30; **Then** lệnh chuyển **Chờ QC** — **không** tự hoàn thành; lệnh chỉ hoàn thành khi QC kết luận đủ (đạt + huỷ ≥ đã làm). |
| AC3 | Error | **Given** lệnh *Chờ QC*, QC mới kết luận 20/30; **When** Quản đốc tự bấm **Hoàn thành**; **Then** từ chối: *"Chưa thể hoàn thành: còn hàng chưa có kết luận QC. Hãy nhập phiếu kiểm định đầu ra cho lệnh này."* |
| AC4 | Error | **Given** lệnh đã *Hoàn thành* hoặc *Đã huỷ*; **When** cập nhật tiến độ; **Then** báo *"Không thể cập nhật lệnh đã hoàn thành hoặc bị hủy"*. |
| AC5 | Error 🔧 | **Given** lệnh yêu cầu 30; **When** nhập đã làm là số âm hoặc lớn hơn 30; **Then** báo *"Số lượng đã làm phải từ 0 đến số lượng yêu cầu"*, không lưu (bản đang chạy **âm thầm cắt về 30**, người dùng không biết). |

#### US-QD-06 · Đề nghị xuất NVL và trả lại NVL lỗi
*Use case: UC12 · API: `POST /api/phieudenghi`, `PUT /api/phieudenghi/:id`, `DELETE /api/phieudenghi/:id` (xoá — thêm 04/11/2026)*

> **Là** Quản đốc, **tôi muốn** lập phiếu đề nghị xuất NVL cho tổ, và khi tổ phát hiện NVL lỗi thì lập phiếu trả lại gắn với đúng phiếu đã xuất,
> **để** kho biết xuất gì cho ai, và hàng lỗi không bị nhập lẫn vào hàng tốt.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** tổ *May 1* cần 50 m vải; **When** Quản đốc lập phiếu *Xuất NVL*, chọn bộ phận, kho xuất, thêm dòng hàng, bấm **Lưu**; **Then** phiếu có mã `PDNX-xxxx`, trạng thái *Chờ duyệt*, chưa động tới tồn kho. |
| AC2 | Happy | **Given** phiếu `PDNX-0012` đã xuất 50 m vải (*Hoàn thành*); **When** lập phiếu *Trả lại SX* chọn phiếu gốc `PDNX-0012`, trả 8 m, ghi lý do *"Vải loang màu"*; **Then** phiếu `PDTL-xxxx` *Chờ duyệt* được tạo, nối với phiếu gốc. |
| AC3 | Error | **Given** màn hình lập phiếu; **When** lưu phiếu không có dòng hàng nào; **Then** báo *"Danh sách hàng không được để trống"*. |
| AC4 | Error | **Given** phiếu trả lại; **When** để trống lý do; **Then** báo *"Phiếu trả lại phải ghi lý do / mô tả lỗi"*. |
| AC5 | Error | **Given** `PDNX-0012` đã xuất 50 m, đã/đang trả 45 m; **When** lập phiếu trả thêm 8 m; **Then** từ chối: *"[VT-001] Vải simili: trả 8 vượt số còn trả được 5 (đã xuất 50, đã/đang trả 45)"*. |
| AC6 | Error | **Given** phiếu gốc chưa hoàn tất xuất kho; **When** lập phiếu trả lại từ phiếu đó; **Then** báo *"Phiếu PDNX-0012 chưa hoàn tất xuất kho — chưa có hàng để trả lại"*. |
| AC7 | Happy | **Given** Quản đốc vừa lập nhầm `PDNX-0020`, phiếu còn *Chờ duyệt*; **When** bấm **Xoá**; **Then** phiếu và dòng hàng bị xoá hẳn, tồn kho không đổi; mã `PDNX-0020` **không cấp lại** cho phiếu sau. |
| AC8 | Error | **Given** phiếu đã được duyệt (hoặc đã bị từ chối); **When** xoá; **Then** báo *"Phiếu PDNX-0020 không còn chờ duyệt — phiếu đã duyệt / từ chối giữ lại làm chứng từ, không xoá được"*. |
| AC9 | Error | **Given** phiếu do Quản đốc lập; **When** Thủ kho bấm xoá; **Then** từ chối *"Chỉ người lập phiếu hoặc Quản trị được xoá phiếu đề nghị"* — Thủ kho bỏ phiếu bằng **Từ chối** (có ghi lý do). |

---

#### US-QD-07 · Nạp định mức BOM từ file Excel
*Use case: UC05 · API: `POST /api/bom/import` · thêm 16/11/2026*

> **Là** Quản đốc, **tôi muốn** nạp định mức của nhiều sản phẩm từ một file Excel (mỗi dòng một vật tư), **để** đưa nhanh bộ định mức
> đang quản lý bằng Excel vào hệ thống mà vẫn được kiểm tra đủ như khi khai báo từng định mức.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** file có 3 dòng: thành phẩm *TP1* gồm phôi *BTP1* × 1 và vải × 1,2 (hao hụt 5 %), phôi *BTP1* gồm keo × 2,5; **When** nạp; **Then** tạo 2 định mức, báo *"Đã thêm 2 định mức mới, thay thế 0 định mức."*; bóc tách 10 *TP1* ra đúng **12,6** vải và **25** keo. |
| AC2 | Happy | **Given** *BTP1* đã có định mức; **When** nạp file có 2 dòng cùng *BTP1* – keo (1 và 0,5, cùng hao hụt); **Then** định mức cũ bị **thay thế toàn bộ**, hai dòng cùng vật tư **cộng dồn** thành 1,5. |
| AC3 | Error | **Given** file có dòng mã vật tư không tồn tại, dòng sản phẩm là *Vật tư*, dòng số lượng 0, dòng sản phẩm tự chứa chính nó; **When** nạp; **Then** báo *"File có 4 dòng lỗi — chưa ghi định mức nào. Hãy sửa file rồi nạp lại."* kèm số dòng và lý do; số dòng định mức trong CSDL không đổi. |
| AC4 | Error | **Given** *TP1* đang chứa *BTP1*; **When** nạp file khai *BTP1* chứa *TP1*; **Then** báo dòng đó *"Định mức tạo vòng lặp: …"*, định mức cũ của *BTP1* còn nguyên. |
| AC5 | Error | **Given** Thủ kho hoặc QC; **When** gọi API nạp định mức; **Then** **403**. |

---

### Tác nhân: Thủ kho (`THU_KHO`)

#### US-TK-01 · Nhập mua có đơn giá — tính giá vốn bình quân
*Use case: UC11 · API: `POST /api/phieunhapxuat` (loại `NHAP_MUA`)*

> **Là** Thủ kho, **tôi muốn** lập phiếu nhập mua ghi rõ số lượng và đơn giá từng dòng,
> **để** hệ thống tự cộng tồn và tính lại **giá vốn bình quân gia quyền** — có giá vốn thì mới tính được giá thành.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** *VT-001* đang tồn 100 cái, giá vốn bình quân 10.000 đ (giá trị 1.000.000 đ); **When** nhập mua 50 cái giá 13.000 đ; **Then** tồn = **150**, giá trị = **1.650.000 đ**, giá vốn bình quân = **11.000 đ**; thẻ kho ghi 1 dòng *Nhập* tồn trước 100 → tồn sau 150, đơn giá vốn 13.000. |
| AC2 | Happy | **Given** phiếu có 3 dòng hàng; **When** bấm **Lưu**; **Then** cả 3 dòng cùng được ghi trong **một giao dịch** (transaction) — tồn kho, thẻ kho và phiếu khớp nhau; mã phiếu tự sinh. |
| AC3 | Error | **Given** phiếu nhập mua; **When** một dòng để đơn giá 0 hoặc trống; **Then** báo *"Phiếu nhập mua bắt buộc nhập đơn giá lớn hơn 0"*, không ghi dòng nào. |
| AC4 | Error | **Given** phiếu; **When** số lượng ≤ 0 hoặc danh sách hàng trống; **Then** báo *"Số lượng phải lớn hơn 0"* / *"Danh sách hàng hóa không được để trống"*. |

#### US-TK-02 · Xuất kho trực tiếp
*Use case: UC11 · API: `POST /api/phieunhapxuat` (loại `XUAT_SAN_XUAT`, `XUAT_BAN`, `XUAT_KHAC`)*

> **Là** Thủ kho, **tôi muốn** lập phiếu xuất kho và hệ thống tự trừ tồn theo giá vốn hiện hành,
> **để** tồn kho trên máy luôn khớp với hàng thật trên kệ.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** *VT-001* tồn 150 cái, giá vốn bình quân 11.000 đ; **When** xuất 30 cái; **Then** tồn = **120**, giá trị = **1.320.000 đ**, giá vốn bình quân **giữ nguyên 11.000 đ**; thẻ kho ghi dòng *Xuất* thành tiền 330.000 đ. |
| AC2 | Happy | **Given** tồn còn 120; **When** xuất hết 120; **Then** tồn = 0 và giá trị tồn = **0 đ tròn** (không đọng số lẻ do làm tròn). |
| AC3 | Error | **Given** phiếu xuất 3 dòng, dòng thứ 2 *VT-002* chỉ còn 5 mà cần 8; **When** bấm **Lưu**; **Then** báo *"Hàng hoá [VT-002] … không đủ tồn kho (Hiện có: 5, Cần: 8)"* và **huỷ toàn bộ** — dòng 1 cũng không bị trừ. |
| AC4 | Error | **Given** Thủ kho lập phiếu; **When** chọn loại phiếu do hệ thống tự sinh (*Nhập trả lại*, *Giải phóng cách ly*, *Xuất huỷ*, *Xuất trả NCC*); **Then** báo *"Loại phiếu không hợp lệ"* — các loại này chỉ sinh ra từ phiếu đề nghị / phiếu QC. |

#### US-TK-03 · Duyệt / từ chối phiếu đề nghị
*Use case: UC13 · API: `PUT /api/phieudenghi/:id/duyet`, `PUT /api/phieudenghi/:id/tuchoi`*

> **Là** Thủ kho, **tôi muốn** xem phiếu đề nghị, ghi số thực xuất từng dòng rồi duyệt, hoặc từ chối kèm lý do,
> **để** chỉ xuất đúng lượng kho thực có và có người chịu trách nhiệm cho mỗi phiếu.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** `PDNX-0015` *Chờ duyệt* đề nghị 50 m vải, kho chỉ cắt được 45 m; **When** Thủ kho ghi thực xuất 45 rồi bấm **Duyệt**; **Then** phiếu *Đã duyệt*, ghi người duyệt + ngày duyệt; **tồn kho chưa đổi** (chỉ đổi khi hoàn tất). |
| AC2 | Happy | **Given** phiếu *Chờ duyệt*; **When** bấm **Từ chối**, ghi lý do; **Then** phiếu *Từ chối*, không bao giờ động tới kho, không tính vào hạn mức trả lại / xuất bù. |
| AC3 | Error | **Given** phiếu đã *Đã duyệt* hoặc *Hoàn thành*; **When** bấm **Duyệt** lần nữa; **Then** báo *"Phiếu không ở trạng thái chờ duyệt"*. |
| AC4 | Error | **Given** phiếu đã *Hoàn thành*; **When** bấm **Từ chối**; **Then** báo *"Không thể từ chối phiếu đã hoàn thành"*. |
| AC5 | Error 🔧 | **Given** người đăng nhập là *QA/QC* hoặc *Quản đốc*; **When** gọi chức năng duyệt / từ chối / hoàn tất (kể cả gọi thẳng API); **Then** 403. |

#### US-TK-04 · Hoàn tất phiếu đề nghị — ghi kho
*Use case: UC13 · API: `PUT /api/phieudenghi/:id/hoantat`*

> **Là** Thủ kho, **tôi muốn** bấm *Hoàn tất* sau khi giao hàng để hệ thống tự trừ / cộng kho và in phiếu A4,
> **để** không phải lập thêm phiếu kho bằng tay cho mỗi phiếu đề nghị.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** `PDNX-0015` *Đã duyệt*, thực xuất 45 m; **When** bấm **Hoàn tất**; **Then** trong **một transaction**: trừ 45 m theo giá vốn bình quân, ghi thẻ kho, tự sinh phiếu kho tham chiếu `PDNX-0015` → phiếu *Hoàn thành*, in được A4 (đầu phiếu lấy từ cấu hình công ty, ≥ 10 dòng, 4 ô ký). |
| AC2 | Happy | **Given** dòng chưa ghi thực xuất (= 0); **When** hoàn tất; **Then** dùng **số đề nghị** của dòng đó. |
| AC3 | Error | **Given** phiếu 3 dòng, dòng 3 thiếu tồn; **When** hoàn tất; **Then** báo *"Hàng hoá [VT-003] … không đủ tồn kho (Hiện có: …, Cần: …)"*, **rollback toàn bộ**, phiếu vẫn *Đã duyệt*. |
| AC4 | Error | **Given** phiếu *Chờ duyệt* / đã *Hoàn thành*; **When** hoàn tất; **Then** báo *"Chỉ hoàn tất được phiếu đã duyệt"* / *"Phiếu đã hoàn tất"* — bấm hai lần không trừ kho hai lần. |
| AC5 | Error 🔧 | **Given** phiếu đã *Đã duyệt*; **When** người lập sửa số lượng; **Then** từ chối: *"Chỉ sửa được phiếu đang chờ duyệt"* (bản đang chạy cho sửa cả phiếu đã duyệt → số đã duyệt bị thay mà không ai duyệt lại). |

#### US-TK-05 · Nhận hàng trả lại vào khu cách ly và xuất bù
*Use case: UC12, UC13 · API: `PUT /api/phieudenghi/:id/hoantat` (loại `TRA_LAI_SX`), `POST /api/phieudenghi` (xuất bù), `GET /api/phieudenghi/:id/theo-doi`*

> **Là** Thủ kho, **tôi muốn** nhận NVL lỗi tổ trả lại vào **khu cách ly** (tách khỏi hàng tốt) rồi xuất bù hàng tốt cho tổ,
> **để** tổ không phải chờ QC mới có hàng làm tiếp, mà hàng lỗi cũng không bị xuất nhầm.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** `PDTL-0003` trả 8 m vải từ `PDNX-0012` (xuất lúc giá 11.000 đ) đã duyệt; **When** hoàn tất; **Then** **tồn cách ly** +8 m theo **đúng giá lúc xuất gốc** 11.000 đ, tồn thường **không đổi**, giá vốn bình quân của tồn thường **không bị pha**. |
| AC2 | Happy | **Given** `PDTL-0003` đã hoàn tất; **When** lập phiếu xuất bù 8 m gắn `PDTL-0003`; **Then** được lập ngay, **không cần chờ QC** kết luận. |
| AC3 | Happy | **Given** mở theo dõi `PDTL-0003`; **When** xem; **Then** thấy đã trả / đã xuất bù / QC đạt – huỷ – trả NCC / còn chờ QC và các phiếu kho sinh ra. |
| AC4 | Error | **Given** `PDTL-0003` đã trả 8, đã xuất bù 5; **When** lập phiếu xuất bù thêm 4; **Then** từ chối: *"[VT-001] Vải simili: xuất bù 4 vượt số còn bù được 3 (đã trả 8, đã/đang bù 5)"*. |
| AC5 | Error | **Given** `PDTL-0003` chưa hoàn tất; **When** lập phiếu xuất bù; **Then** báo *"Phiếu PDTL-0003 chưa hoàn tất nhập hàng trả lại — chưa xuất bù được"*. |
| AC6 | Error | **Given** hai phiếu trả lại cùng phiếu gốc được duyệt song song, tổng vượt số đã xuất; **When** hoàn tất phiếu thứ hai; **Then** hạn mức được **kiểm lại ngay trong transaction** → từ chối phiếu thứ hai. |

---

#### US-TK-06 · Kiểm kê — điều chỉnh tồn kho
*Use case: UC09 · API: `POST /api/tonkho/kiem-ke` · thêm 16/11/2026*

> **Là** Thủ kho, **tôi muốn** nhập số đếm thực tế của từng mã (sửa một mã trên màn hình hoặc nạp cả file Excel kiểm kê), **để** tồn trên
> hệ thống khớp kho thật — mà mỗi lần tồn thay đổi vẫn có phiếu và thẻ kho giải thích, không ai sửa thẳng con số.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** *VT-001* chưa có tồn; **When** Thủ kho nhập số thực tế **10**, lý do *Tồn đầu kỳ*; **Then** hệ thống sinh phiếu *Nhập khác* `PN-xxxx` 10 đơn vị, thẻ kho ghi **0 → 10** với diễn giải `Kiểm kê: Tồn đầu kỳ`. |
| AC2 | Happy | **Given** tồn *VT-001* = 10, *VT-002* = 8, *BTP-01* = 3; **When** nạp file kiểm kê 12,5 / 6 / 3; **Then** **một** phiếu *Nhập khác* (+2,5) và **một** phiếu *Xuất khác* (−2); *BTP-01* trùng số nên không sinh dòng nào; báo số mã tăng 1, giảm 1, không đổi 1. |
| AC3 | Happy | **Given** *VT-002* tồn 6; **When** Quản trị bấm **Xoá tồn** (đưa về 0), lý do *Hàng hỏng, loại bỏ*; **Then** sinh phiếu *Xuất khác* đúng 6; thẻ kho liên hoàn 0 → 8 → 6 → 0. |
| AC4 | Happy | **Given** tồn *VT-001* = 12,5; **When** nhập số thực tế 12,5; **Then** báo *"Số thực tế trùng với tồn trên hệ thống — không có gì để điều chỉnh."*, không sinh phiếu. |
| AC5 | Error | **Given** màn hình điều chỉnh; **When** để trống lý do; **Then** báo *"Phải ghi lý do điều chỉnh tồn kho"*. File có mã không tồn tại, số âm hoặc mã lặp lại → *"Có 3 dòng lỗi — chưa điều chỉnh dòng nào. Hãy sửa rồi nạp lại."*, tồn không đổi. |
| AC6 | Error | **Given** Quản đốc hoặc QC; **When** gọi API điều chỉnh tồn; **Then** **403**. |

---

### Tác nhân: Nhân viên QA/QC (`QA_QC`)

#### US-QC-01 · Kiểm tra chất lượng đầu vào
*Use case: UC10 · API: `POST /api/qaqc` (loại `DAU_VAO`)*

> **Là** nhân viên QC, **tôi muốn** ghi kết quả kiểm NVL nhập về theo hình thức kiểm toàn bộ hoặc kiểm xác suất,
> **để** có số liệu đánh giá nhà cung cấp và biết lô nào chỉ được kiểm mẫu.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** lô 500 cái nẹp vừa nhập; **When** QC chọn *Kiểm xác suất*, cỡ lô 500, kiểm mẫu 50: đạt 48, sửa lại 0, huỷ 2, kết luận *Duyệt một phần*; **Then** phiếu được lưu, số lỗi tự tính = 2 (không nhập tay). |
| AC2 | Happy | **Given** phiếu mới lập, chưa kiểm xong; **When** lưu với kết quả *Chờ kiểm tra*; **Then** được phép để trống số đạt / lỗi. |
| AC3 | Error | **Given** phiếu kết luận *Đạt*; **When** dòng có kiểm 50 mà đạt 45 + sửa lại 0 + huỷ 2; **Then** báo *"Dòng 1: đạt (45) + sửa lại (0) + huỷ (2) phải bằng số kiểm tra (50)"*. |
| AC4 | Error | **Given** kiểm xác suất; **When** cỡ lô 30 < số mẫu 50; **Then** báo *"Dòng 1: cỡ lô (30) phải lớn hơn hoặc bằng số mẫu kiểm (50)"*. |
| AC5 | Error | **Given** phiếu *đầu vào*; **When** gắn một lệnh sản xuất; **Then** báo *"Chỉ phiếu kiểm ĐẦU RA mới gắn được với lệnh sản xuất"* (CSDL cũng chặn bằng ràng buộc CHECK). |

#### US-QC-02 · Kiểm hàng xuất kho cho sản xuất
*Use case: UC10 · API: `POST /api/qaqc` (loại `XUAT_KHO`)*

> **Là** nhân viên QC, **tôi muốn** kiểm xác suất NVL trước khi giao cho tổ, gắn với đúng phiếu đề nghị xuất,
> **để** sau này đối chiếu được tỷ lệ lỗi lọt qua kiểm xác suất với số hàng tổ trả lại.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** `PDNX-0015` đã duyệt; **When** QC lập phiếu *Kiểm hàng xuất kho* chọn `PDNX-0015`, kiểm mẫu 10/45 m, kết luận *Đạt*; **Then** phiếu được lưu, gắn `PDNX-0015`; **tồn kho không đổi** (phiếu này không động kho). |
| AC2 | Error | **Given** phiếu *Kiểm hàng xuất kho*; **When** không chọn phiếu đề nghị nào; **Then** báo *"Phiếu kiểm hàng xuất kho phải chọn phiếu Xuất NVL"*. |
| AC3 | Error | **Given** chọn một phiếu không phải loại Xuất NVL, hoặc phiếu còn *Chờ duyệt*; **When** lưu; **Then** báo *"Phiếu được kiểm phải là phiếu Xuất NVL"* / *"Phiếu PDNX-0016 chưa được duyệt xuất"*. |

#### US-QC-03 · Nghiệm thu lệnh sản xuất (QC đầu ra)
*Use case: UC10 · API: `POST /api/qaqc`, `PUT /api/qaqc/:id` (loại `DAU_RA`)*

> **Là** nhân viên QC, **tôi muốn** ghi kết quả kiểm thành phẩm của từng lệnh: đạt, trả tổ sửa lại, hay huỷ,
> **để** lệnh chỉ được đóng khi toàn bộ hàng đã có kết luận cuối — không phải cứ tổ báo đủ số là xong.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** lệnh `LS-0020` đã làm 30, *Chờ QC*; **When** QC lập phiếu đầu ra gắn `LS-0020`: đạt 25, sửa lại 3, huỷ 2, kết luận *Duyệt một phần*; **Then** lệnh ghi đạt 25 / huỷ 2 / sửa lại 3, **vẫn Chờ QC** vì 25 + 2 < 30. |
| AC2 | Happy | **Given** tiếp AC1, tổ sửa xong 3 cái; **When** QC lập phiếu kiểm lại 3: đạt 3, kết luận *Đạt*; **Then** lệnh đạt 28 + huỷ 2 = 30 → **tự chuyển Hoàn thành**. Hàng sửa lại được kiểm hai lần nhưng **chỉ tính một lần** vào đạt / huỷ. |
| AC3 | Error | **Given** phiếu kết luận; **When** đạt + sửa lại + huỷ ≠ số kiểm tra; **Then** báo *"Dòng 1: đạt (…) + sửa lại (…) + huỷ (…) phải bằng số kiểm tra (…)"*. |
| AC4 | Error | **Given** lệnh không tồn tại; **When** gắn vào phiếu; **Then** báo *"Không tìm thấy lệnh sản xuất được tham chiếu"*. |
| AC5 | Error 🔧 | **Given** QC lưu nháp phiếu (*Chờ kiểm tra*) đã gõ sẵn đạt 30; **When** lưu; **Then** lệnh **không đổi** — chỉ phiếu **đã kết luận** mới được cộng vào lệnh (bản đang chạy cộng cả phiếu nháp → lệnh có thể tự đóng khi QC chưa kết luận). |

#### US-QC-04 · Xử lý NVL lỗi trả lại
*Use case: UC10 · API: `POST /api/qaqc`, `PUT /api/qaqc/:id` (loại `HANG_TRA_LAI`)*

> **Là** nhân viên QC, **tôi muốn** kết luận hàng trong khu cách ly theo 4 hướng: đạt (dùng lại), sửa lại, trả nhà cung cấp, huỷ,
> **để** kho tự xử lý đúng: hàng đạt về lại tồn thường, hàng hỏng ra khỏi kho có chứng từ.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** `PDTL-0003` đã nhập 8 m vào cách ly; **When** QC kết luận: đạt 3, trả NCC 4 (chọn nhà cung cấp *Cty Vải ABC*), huỷ 1; **Then** trong **một transaction** hệ thống sinh 3 phiếu kho: *Giải phóng cách ly* (`PCL-xxxx`, 3 m về tồn thường), *Xuất trả NCC* 4 m, *Xuất huỷ* 1 m; tồn cách ly về 0; phiếu QC bị **khoá**. |
| AC2 | Happy | **Given** QC chưa chắc chắn; **When** dồn hết vào *sửa lại*; **Then** **không sinh phiếu kho nào**, hàng vẫn nằm cách ly, chờ phiếu kiểm lại (mặc định giao diện chọn hướng này để lỡ bấm lưu cũng không xả hàng lỗi). |
| AC3 | Error | **Given** có số lượng *trả NCC*; **When** lưu mà chưa chọn nhà cung cấp; **Then** báo *"Có hàng trả nhà cung cấp — phải chọn nhà cung cấp"*. |
| AC4 | Error | **Given** `PDTL-0003` còn chờ QC 5 m; **When** QC kiểm 6 m; **Then** báo *"[VT-001] Vải simili: kiểm 6 vượt số đang chờ xử lý 5"*. |
| AC5 | Error | **Given** phiếu QC đã ghi kho; **When** sửa số lượng; **Then** báo *"Phiếu đã ghi kho (đã sinh phiếu nhập/xuất) — chỉ sửa được ghi chú. Sai sót thì lập phiếu kho điều chỉnh."* |
| AC6 | Error | **Given** phiếu kiểm *đầu vào* / *đầu ra*; **When** ghi số *trả NCC*; **Then** báo *"Dòng 1: chỉ phiếu xử lý hàng trả lại mới ghi được trả nhà cung cấp"*. |

#### US-QC-05 · Lưu nháp, sửa và xoá phiếu kiểm định
*Use case: UC10 · API: `PUT /api/qaqc/:id`, `DELETE /api/qaqc/:id` · thêm 04/11/2026*

> **Là** nhân viên QC, **tôi muốn** lưu nháp phiếu đang kiểm dở, sửa phiếu khi gõ nhầm, và xoá phiếu nháp không dùng nữa,
> **để** chỉ những phiếu đã kết luận mới được tính vào lệnh / kho, còn phiếu ghi tạm không làm lệch số nào.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** lệnh `LS-0030` đã làm 10, *Chờ QC*; QC bấm **Lưu nháp** phiếu đầu ra gắn lệnh (*Chờ kiểm tra*) → lệnh chưa đổi; **When** mở phiếu, bấm **Sửa**, ghi đạt 10 và **Lưu phiếu**; **Then** phiếu thành *Đạt*, lúc này mới cộng vào lệnh → lệnh **tự Hoàn thành**. |
| AC2 | Happy | **Given** phiếu nháp `QC-0041`; **When** bấm **Xoá**; **Then** phiếu và các dòng kiểm bị xoá hẳn; số đạt / huỷ của lệnh và tồn kho không đổi. |
| AC3 | Error | **Given** phiếu `QC-0042` đã kết luận; **When** xoá; **Then** báo *"Phiếu QC-0042 đã kết luận — chỉ xoá được phiếu nháp (Chờ kiểm tra)"*, phiếu vẫn còn. |
| AC4 | Error | **Given** lệnh của phiếu đã *Hoàn thành*; **When** sửa số đạt / huỷ của phiếu; **Then** báo *"Lệnh LS-0030 đã hoàn thành — không thêm / sửa kết quả QC được nữa"* (phiếu đã ghi kho thì chỉ sửa được ghi chú — US-QC-04 AC5). |

---

### Tác nhân: Tổ trưởng (`TO_TRUONG`)

> Thêm ngày 02/11/2026 theo trả lời câu hỏi mở 3: *tổ trưởng được lập phiếu đề nghị*. SV chốt thêm: tổ trưởng **không** báo tiến độ
> (số đã làm vẫn do Quản đốc xác nhận), menu chỉ có *Tiến độ tổ* và *Phiếu đề nghị*. Mọi việc chỉ trong phạm vi **tổ của tài khoản**.

#### US-TT-01 · Lập phiếu đề nghị xuất NVL / trả lại hàng lỗi cho tổ mình
*Use case: UC12 · API: `POST /api/phieudenghi`*

> **Là** tổ trưởng, **tôi muốn** tự lập phiếu đề nghị xuất NVL và phiếu trả lại NVL lỗi cho tổ mình,
> **để** không phải chờ Quản đốc lập thay — tổ biết rõ nhất mình cần gì và hàng nào lỗi.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** tổ trưởng *Tổ May bọc* đăng nhập; **When** lập phiếu *Xuất NVL* 30 m vải, **không chọn bộ phận**; **Then** phiếu `PDNX-xxxx` *Chờ duyệt*, bộ phận = *Tổ May bọc* (tổ của tài khoản), người tạo = tổ trưởng; chưa động kho. |
| AC2 | Happy | **Given** phiếu xuất NVL của tổ đã hoàn tất; **When** lập phiếu *Trả lại SX* 5 m, ghi lý do; **Then** `PDTL-xxxx` *Chờ duyệt* nối phiếu gốc (hạn mức như US-QD-06); sau khi Thủ kho hoàn tất, tổ trưởng lập được phiếu **xuất bù** gắn phiếu trả lại. |
| AC3 | Error | **Given** tổ trưởng; **When** lập phiếu *xuất bán*, *điều chuyển* hoặc *nhập NVL* (kể cả gọi thẳng API); **Then** 403 *"Tổ trưởng chỉ lập phiếu xuất NVL hoặc trả lại hàng lỗi"*, không lưu. |
| AC4 | Error | **Given** tổ trưởng *Tổ May bọc*; **When** chọn bộ phận là *Tổ Composite*; **Then** 403 *"Tổ trưởng chỉ lập phiếu cho tổ của mình"* — không âm thầm đổi về tổ mình, không lưu. |
| AC5 | Error | **Given** phiếu xuất NVL của *Tổ Composite* đã hoàn tất; **When** tổ trưởng *Tổ May bọc* lập phiếu trả lại từ phiếu đó; **Then** 403 *"Phiếu liên kết thuộc tổ khác — tổ trưởng chỉ trả lại / xuất bù hàng của tổ mình"*. |
| AC6 | Error | **Given** phiếu của tổ mình đang *Chờ duyệt*; **When** tổ trưởng gọi duyệt / từ chối / hoàn tất; **Then** 403 — người lập không tự duyệt, phiếu giữ nguyên *Chờ duyệt*. |

#### US-TT-02 · Theo dõi phiếu đề nghị của tổ mình
*Use case: UC12 · API: `GET /api/phieudenghi`, `GET /api/phieudenghi/:id`, `GET /api/phieudenghi/:id/theo-doi`, `PUT /api/phieudenghi/:id`*

> **Là** tổ trưởng, **tôi muốn** xem các phiếu của tổ đã được duyệt / xuất chưa, hàng trả lại đã trả được bao nhiêu và sửa phiếu còn chờ duyệt,
> **để** biết khi nào nhận được vật tư mà không phải hỏi kho.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** tổ có phiếu do tổ trưởng và do Quản đốc lập; tổ khác cũng có phiếu; **When** tổ trưởng mở danh sách phiếu đề nghị; **Then** chỉ thấy phiếu có bộ phận = tổ mình (kể cả phiếu Quản đốc lập cho tổ); tìm theo tên tổ khác → rỗng. |
| AC2 | Happy | **Given** phiếu của tổ đang *Chờ duyệt*; **When** sửa số lượng; **Then** lưu được. Theo dõi phiếu xuất của tổ → thấy đã xuất / đã trả / còn trả được theo từng mã. |
| AC3 | Error | **Given** phiếu của tổ khác; **When** xem chi tiết, theo dõi hoặc sửa (kể cả gọi thẳng API bằng id); **Then** 403 *"Tổ trưởng chỉ xem và sửa được phiếu của tổ mình"*. Phiếu xuất bán của tổ mình (Quản đốc lập) → xem được nhưng sửa bị 403 *"Tổ trưởng chỉ sửa phiếu xuất NVL hoặc trả lại hàng lỗi"*. |
| AC4 | Error | **Given** tổ trưởng; **When** gọi API ngoài phạm vi (tồn kho, trang chủ chung, lệnh, kế hoạch, BOM, QC, đối tác, phiếu kho, tài khoản); **Then** 403. Danh sách hàng hoá (để chọn hàng cho phiếu) vẫn đọc được nhưng **không có giá vốn**. |

#### US-TT-03 · Xem tiến độ sản xuất của tổ mình
*Use case: UC15 · API: `GET /api/dashboard/tien-do-to`*

> **Là** tổ trưởng, **tôi muốn** xem các lệnh đang mở của tổ: đã làm bao nhiêu, QC đã đạt bao nhiêu, lệnh nào quá hạn,
> **để** sắp xếp người làm cho kịp hạn mà không phải hỏi Quản đốc.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** lệnh của tổ yêu cầu 20, đã làm 12, QC đạt 8 / huỷ 1 / sửa lại 1; **When** mở *Tiến độ tổ*; **Then** thấy lệnh đó với từng sản phẩm: yêu cầu / đã làm / đạt / huỷ / đang sửa lại, **đã làm 60 % · QC đạt 40 %**; 4 thẻ số: lệnh đang làm, chờ QC, hoàn thành trong tháng, phiếu chờ duyệt; lệnh của tổ khác không có. |
| AC2 | Happy | **Given** lệnh có hạn đã qua; phiếu trả lại của tổ đã nhập 3 m vào cách ly, chưa QC; **When** xem trang; **Then** lệnh được đánh dấu **quá hạn**; phiếu trả lại hiện *"còn 3 chờ QC"*. |
| AC3 | Error | **Given** tổ trưởng *Tổ May bọc*; **When** gọi API kèm `?toSanXuatId=` của tổ khác; **Then** máy chủ **bỏ qua** tham số, vẫn chỉ trả *Tổ May bọc* — không xem được tổ khác. |
| AC4 | Error | **Given** tổ trưởng; **When** gọi báo tiến độ, đổi trạng thái hoặc xem chi tiết lệnh; **Then** 403 — số đã làm không đổi (tổ trưởng chỉ xem, SV chốt). |
| AC5 | Error | **Given** Quản đốc / Quản trị xem tiến độ một tổ; **When** không chọn tổ / tổ không tồn tại / vai trò Thủ kho, QA/QC gọi API; **Then** lần lượt *"Vui lòng chọn tổ sản xuất"* (400), *"Không tìm thấy tổ sản xuất"* (404), 403. |

---

### Khác biệt so với bản đang chạy (phát hiện khi viết AC)

| # | Story | Bản đang chạy (MongoDB) | Bản đồ án (SQL Server) |
|---|---|---|---|
| 1 | US-QD-03 AC5 | ⚠️ **Lỗ hổng phân quyền:** `POST /api/khsx` nhận `trangThai: 'DA_DUYET'` (validator cho phép), `PUT /api/khsx/:id` gán thẳng `trangThai` từ body → Quản đốc **tự duyệt** kế hoạch của mình bằng cách gọi API, dù giao diện chỉ hiện nút Duyệt cho Admin | Quản đốc chỉ gửi được `DANG_LAP` / `CHO_DUYET`; duyệt chỉ qua route của Admin |
| 2 | US-TK-03 AC5 | ⚠️ **Lỗ hổng phân quyền:** route phiếu đề nghị chỉ kiểm *đã đăng nhập* → QA/QC gọi thẳng API duyệt / hoàn tất được (đã ghi ở M0 mục 4.1) | `authorizeRoles('ADMIN','THU_KHO')` cho duyệt / từ chối / hoàn tất |
| 3 | US-QC-03 AC5 | ⚠️ `dongBoKetQuaQC` cộng **mọi** phiếu đầu ra, kể cả phiếu nháp *Chờ kiểm tra* → lệnh có thể tự *Hoàn thành* khi QC chưa kết luận | Chỉ cộng phiếu `ketQua` ∈ {DAT, KHONG_DAT, DUYET_MOT_PHAN} |
| 4 | US-TK-04 AC5 | Sửa được phiếu đề nghị đã duyệt (chỉ chặn *Hoàn thành*) → số đã duyệt bị thay mà không ai duyệt lại | Chỉ sửa khi *Chờ duyệt* |
| 5 | US-QD-03 AC6, US-QD-04, US-QD-06 | Mã phiếu / kế hoạch / lệnh sinh bằng `đếm số bản ghi + 1` → xoá một bản ghi rồi tạo mới sẽ **trùng mã** → lỗi 500 | Sinh mã từ `IDENTITY` / `SEQUENCE` của SQL Server |
| 6 | US-AD-03 AC4 | Đổi trạng thái kế hoạch không kiểm trạng thái hiện tại (đi ngược được: *Hoàn thành* → *Đã duyệt*) | Chỉ cho chuyển theo sơ đồ trạng thái |
| 7 | US-QD-01 AC5 | Lưu BOM không kiểm vòng lặp; chỉ phát hiện lúc bóc tách (ghi log) | Kiểm vòng lặp lúc lưu bằng CTE đệ quy (đã có trong `sql/bom_mrp.sql`) |
| 8 | US-QD-04 AC4 | Phát lệnh không kiểm kế hoạch đã duyệt | Chặn ở backend |
| 9 | US-QD-05 AC5 | Số đã làm vượt yêu cầu bị cắt âm thầm; số âm không bị chặn ở backend (CSDL SQL có `CHECK >= 0`) | Báo lỗi rõ ràng |
| 10 | US-AD-04 AC5 | Import giá vốn bỏ qua dòng lỗi không báo; parser CSV tách bằng dấu phẩy thô, lệch cột khi có ngoặc kép | Báo từng dòng lỗi; parser CSV đúng chuẩn |
| 11 | US-AD-05 AC4 | Xoá kho / tổ không kiểm đang được dùng | Chặn bằng khoá ngoại; cho *ngừng sử dụng* (`trangThai`) |
| 12 | US-CH-03 AC4 | Báo cáo NXT không kiểm khoảng ngày | Kiểm *từ ngày ≤ đến ngày* |
| 13 | US-CH-01 AC4 | Thông báo chặn đăng nhập viết không dấu | Viết có dấu |
| 14 | US-TK-04 (phát hiện ở Bước 5) | Phiếu đề nghị **nhập NVL** hoàn tất thành phiếu nhập mua **đơn giá 0**, kế thừa giá bình quân — trái quy tắc nhập mua bắt buộc đơn giá | Thêm ô đơn giá cho phiếu nhập NVL, Thủ kho điền khi duyệt (B5 — F5.3, S2) |

> Mục 1–3 là lỗi **có thật ở app xưởng đang dùng** — đã báo riêng để vá trong thư mục `Xưởng GT`, không phụ thuộc đồ án.

### Câu hỏi mở (cần hỏi xưởng / GVHD)

> **Trong khi chờ trả lời**, `SRS.md` (Phần 0, mục 0.5) chốt **phương án mặc định tạm** cho từng câu để code không bị chặn —
> trả lời khác thì sửa đúng chỗ được chỉ ra ở đó.

1. **Phát lệnh có "giải phóng" vật tư đã giữ chỗ không?** Code hiện tại: phát lệnh từ kế hoạch → kế hoạch chuyển ngay *Hoàn thành*
   → vật tư thôi bị giữ chỗ, dù **chưa xuất kho**. Kế hoạch khác lập lúc đó sẽ thấy tồn khả dụng cao hơn thực tế.
   Phương án: giữ chỗ tới khi phiếu xuất NVL của lệnh hoàn tất.
2. **Có cho làm vượt số yêu cầu không?** (US-QD-05 AC5) — nếu xưởng hay làm dư để bù hàng lỗi thì nên cho vượt và ghi nhận, thay vì chặn.
3. **Ai được lập phiếu đề nghị?** Hiện Quản trị, Quản đốc, Thủ kho đều lập được. Tổ trưởng có cần tài khoản riêng không, hay Quản đốc lập thay?
   ✅ *Trả lời 02/11:* tổ trưởng **được** lập phiếu đề nghị (không báo tiến độ) → thêm tác nhân Tổ trưởng, US-TT-01…03.
   Câu 1, 2 trả lời **không** (giữ mặc định tạm) — xem `SRS.md` mục 0.5.
4. **Phạm vi đồ án:** 31 story / 155 AC *(lúc hỏi: 23 / 107)* là toàn bộ hệ thống. Nếu thời gian không đủ, đề xuất ưu tiên demo trọn luồng
   **US-QD-02 → QD-03 → AD-03 → QD-04 → QD-05 → QC-03** (kế hoạch → lệnh → nghiệm thu) và **US-TK-01 → TK-02 → TK-04** (kho + giá vốn).

---

## Bước 4 — Sơ đồ luồng người dùng (User Flow)

> Theo khung *"6 bước triển khai dự án phần mềm"* của GVHD: tối thiểu **2 luồng** — (1) đăng nhập / xác thực,
> (2) chức năng cốt lõi — vẽ đúng 4 ký hiệu, có **điểm rẽ nhánh** và **vòng lặp lỗi**.
> Nguồn Mermaid ở `diagrams/uf-*.mmd`, ảnh ở `diagrams/out/uf-*.png` (cách xuất lại: `diagrams/README.md`).

### Ký hiệu

| Ký hiệu | Ý nghĩa | Trong sơ đồ |
|---|---|---|
| **Hình oval** | Bắt đầu / Kết thúc | Nền đen chữ trắng |
| **Hình chữ nhật** | Màn hình / tác vụ | Xanh nhạt = **màn hình**; trắng viền xanh = **người dùng thao tác**; xám = **hệ thống xử lý**; đỏ nhạt = **báo lỗi** |
| **Hình thoi** | Điểm quyết định (Đúng / Sai) | Vàng |
| **Mũi tên** | Hướng đi | Có nhãn ở nhánh rẽ |

Mọi ô **báo lỗi** đều có mũi tên **quay lại bước nhập** (vòng lặp lỗi) hoặc dẫn tới một điểm kết thúc rõ ràng —
không có nhánh nào làm hệ thống "đứng im".

### Danh sách luồng

| Hình | Luồng | Story | Vòng lặp lỗi | File |
|---|---|---|---|---|
| UF1a | **Đăng nhập** *(luồng bắt buộc 1)* | US-CH-01 AC1–AC4 | Sai định dạng → nhập lại · Sai email/mật khẩu → nhập lại | `out/uf-1a-dang-nhap.png` |
| UF1b | Duy trì phiên làm việc & đăng xuất | US-CH-01 AC5 | Vào trang sai vai trò → về trang chính · Gặp 401 → tự đăng xuất về UF1a | `out/uf-1b-phien-lam-viec.png` |
| UF2 | **Lập kế hoạch sản xuất & bóc tách vật tư** *(luồng cốt lõi 2)* | US-QD-02, QD-03, AD-03 | Chưa chọn thành phẩm → chọn lại · Chưa chọn tổ → chọn lại · Quản trị trả về → sửa lại | `out/uf-2-ke-hoach-san-xuat.png` |
| UF3 | Nghiệm thu lệnh sản xuất qua QC | US-QD-05, QC-03 | Số đã làm sai → nhập lại · Tổng QC lệch → nhập lại · Còn hàng sửa lại → kiểm lại | `out/uf-3-nghiem-thu-qc.png` |

#### Vì sao luồng 1 không có "Đăng ký / OTP" như ví dụ của GVHD?
Phần mềm dùng **nội bộ xưởng**: tài khoản do **Quản trị cấp** và gán vai trò (US-AD-01), nhân viên không tự đăng ký.
Vì vậy luồng xác thực tập trung vào những rủi ro thật của hệ thống nội bộ: **sai mật khẩu**, **dò mật khẩu**
(chặn sau 100 lần / 15 phút), **tài khoản đã khoá** (nhân viên nghỉ việc) và **phiên hết hạn / bị khoá giữa chừng** (UF1b).

#### Vì sao chọn "Lập kế hoạch & bóc tách" làm luồng cốt lõi?
Đây là chức năng **chỉ hệ thống này có** và là lý do xưởng cần phần mềm: Excel không làm được bóc tách BOM đa cấp
theo **tồn khả dụng** (trừ phần đã hứa cho kế hoạch khác). Luồng đi qua **2 tác nhân** (Quản đốc lập → Quản trị duyệt),
thể hiện nguyên tắc *người lập không tự duyệt* ở Bước 2.

### Quan hệ với sơ đồ hoạt động HĐ1–HĐ5 (M0)

| | User Flow (Bước 4) | Sơ đồ hoạt động HĐ1–HĐ5 (M0 mục 6) |
|---|---|---|
| Góc nhìn | **Người dùng**: thấy màn hình nào, bấm gì, gặp lỗi gì | **Nghiệp vụ**: ai làm bước nào, dữ liệu đi đâu |
| Mức chi tiết | Thông báo lỗi nguyên văn, vòng lặp nhập lại | Giao dịch (transaction), commit / rollback, giá vốn |
| Dùng cho | Thiết kế giao diện, kiểm thử theo AC | Thiết kế backend, CSDL |

Hai bộ sơ đồ **bổ sung** cho nhau. Các luồng nghiệp vụ còn lại (phiếu đề nghị, nhập mua & giá vốn, hàng lỗi trả lại)
đã có ở HĐ3–HĐ5, không vẽ lại dạng user flow để tránh trùng lặp.

### Mã nguồn sơ đồ luồng (Mermaid — đọc trực tiếp được, không cần ảnh)

#### Luồng 1a — Đăng nhập (US-CH-01)

```mermaid
---
title: "Luồng 1a — Đăng nhập (US-CH-01)"
---
flowchart TD
  S([BẮT ĐẦU<br/>Mở ứng dụng]):::mo --> D0{"Trình duyệt đã lưu<br/>phiên đăng nhập?"}:::qd
  D0 -- "Có" --> X0([KẾT THÚC<br/>Vào thẳng Trang chính — xem Luồng 1b]):::mo
  D0 -- "Chưa" --> L1["Màn hình Đăng nhập"]:::mh
  L1 --> L2["Nhập Email & Mật khẩu"]:::tv
  L2 --> L3["Nhấn nút 'Đăng nhập'"]:::tv
  L3 --> D1{"Ô nhập hợp lệ?<br/>(đủ 2 ô, email có @)"}:::qd
  D1 -- "Sai" --> E1["Báo lỗi ngay dưới ô nhập"]:::loi
  E1 --> L2
  D1 -- "Đúng" --> D2{"Quá 100 lần thử<br/>trong 15 phút?"}:::qd
  D2 -- "Có" --> E2["Báo 'Đăng nhập quá nhiều lần,<br/>vui lòng thử lại sau'"]:::loi
  E2 --> X1([KẾT THÚC<br/>Chờ 15 phút]):::mo
  D2 -- "Không" --> D3{"Email tồn tại và<br/>mật khẩu khớp bản băm bcrypt?"}:::qd
  D3 -- "Sai" --> E3["Báo 'Email hoặc mật khẩu không hợp lệ'<br/>(không nói rõ sai ô nào)"]:::loi
  E3 --> L2
  D3 -- "Đúng" --> D4{"Tài khoản<br/>đang bị khoá?"}:::qd
  D4 -- "Có" --> E4["Báo 'Tài khoản của bạn đã bị khóa'"]:::loi
  E4 --> X2([KẾT THÚC<br/>Liên hệ Quản trị]):::mo
  D4 -- "Không" --> T1["Lưu token + họ tên + vai trò<br/>vào trình duyệt"]:::ht
  T1 --> X3([KẾT THÚC<br/>Trang chính — menu theo vai trò]):::mo

  classDef mo fill:#0f172a,stroke:#0f172a,color:#ffffff
  classDef mh fill:#dbeafe,stroke:#2563eb,color:#0f172a
  classDef tv fill:#ffffff,stroke:#2563eb,color:#0f172a
  classDef qd fill:#fef9c3,stroke:#ca8a04,color:#0f172a
  classDef loi fill:#fee2e2,stroke:#dc2626,color:#0f172a
  classDef ht fill:#f1f5f9,stroke:#475569,color:#0f172a
```

#### Luồng 1b — Duy trì phiên làm việc & đăng xuất (US-CH-01 AC5)

```mermaid
---
title: "Luồng 1b — Duy trì phiên làm việc & đăng xuất (US-CH-01 AC5)"
---
flowchart TD
  S([BẮT ĐẦU<br/>Đã đăng nhập]):::mo --> M1["Trang chính — menu theo vai trò"]:::mh
  M1 --> M2["Chọn chức năng / thao tác"]:::tv
  M2 --> D5{"Trang thuộc<br/>vai trò của mình?"}:::qd
  D5 -- "Không" --> E5["Trang 'Không có quyền truy cập'"]:::loi
  E5 --> M1
  D5 -- "Có" --> D6{"Máy chủ trả 401?<br/>(token hết hạn / tài khoản vừa bị khoá)"}:::qd
  D6 -- "Có" --> E6["Tự đăng xuất: xoá phiên đã lưu"]:::loi
  E6 --> X1([KẾT THÚC<br/>Về màn hình Đăng nhập — Luồng 1a]):::mo
  D6 -- "Không" --> H1["Hiển thị / lưu dữ liệu"]:::ht
  H1 --> D7{"Bấm 'Đăng xuất'?"}:::qd
  D7 -- "Chưa" --> M2
  D7 -- "Có" --> O1["Xoá phiên đã lưu"]:::ht
  O1 --> X2([KẾT THÚC<br/>Về màn hình Đăng nhập]):::mo

  classDef mo fill:#0f172a,stroke:#0f172a,color:#ffffff
  classDef mh fill:#dbeafe,stroke:#2563eb,color:#0f172a
  classDef tv fill:#ffffff,stroke:#2563eb,color:#0f172a
  classDef qd fill:#fef9c3,stroke:#ca8a04,color:#0f172a
  classDef loi fill:#fee2e2,stroke:#dc2626,color:#0f172a
  classDef ht fill:#f1f5f9,stroke:#475569,color:#0f172a
```

#### Luồng 2 — Lập kế hoạch sản xuất & bóc tách vật tư (US-QD-02, QD-03, AD-03)

```mermaid
---
title: "Luồng 2 — Lập kế hoạch sản xuất & bóc tách vật tư (US-QD-02, QD-03, AD-03)"
---
flowchart TD
  S([BẮT ĐẦU<br/>Quản đốc mở Sản xuất → Kế hoạch]):::mo --> A1["Màn hình Lập kế hoạch"]:::mh
  A1 --> A2["Chọn thành phẩm + số lượng<br/>(thêm nhiều dòng)"]:::tv
  A2 --> A3["Chọn chế độ: 'Chỉ cấp 1' / 'Nổ hết tới NVL'"]:::tv
  A3 --> A4["Nhấn 'Bóc tách Vật Tư'"]:::tv
  A4 --> D1{"Có ít nhất 1 thành phẩm,<br/>số lượng nguyên dương?"}:::qd
  D1 -- "Sai" --> E1["Báo 'Vui lòng chọn ít nhất một<br/>thành phẩm để sản xuất'"]:::loi
  E1 --> A2
  D1 -- "Đúng" --> H1["Hệ thống bóc tách BOM đệ quy,<br/>cộng hao hụt, gộp vật tư dùng chung,<br/>làm tròn MỘT LẦN theo ĐVT"]:::ht
  H1 --> H2["Tính đã cam kết (KH đang mở, cùng cấp)<br/>khả dụng = tồn − đã cam kết<br/>cần mua = max(0, cần − khả dụng)"]:::ht
  H2 --> A5["Bảng vật tư: dòng thiếu xếp đầu"]:::mh
  A5 --> D2{"Quản đốc chấp nhận<br/>kết quả?"}:::qd
  D2 -- "Sửa lại số lượng" --> A2
  D2 -- "Chấp nhận" --> A6["Chọn tổ sản xuất, nhấn 'Lưu kế hoạch'"]:::tv
  A6 --> D3{"Đã chọn<br/>tổ sản xuất?"}:::qd
  D3 -- "Chưa" --> E3["Báo 'Vui lòng chọn tổ sản xuất'"]:::loi
  E3 --> A6
  D3 -- "Rồi" --> H3["Cấp mã KHSX-xxx, trạng thái CHỜ DUYỆT<br/>Máy chủ tự bóc tách lại CẢ HAI CẤP để giữ chỗ"]:::ht
  H3 --> B1["Quản trị mở danh sách kế hoạch chờ duyệt"]:::mh
  B1 --> D4{"Quản trị<br/>duyệt?"}:::qd
  D4 -- "Huỷ" --> B2["Trạng thái ĐÃ HUỶ<br/>vật tư thôi bị giữ chỗ"]:::loi
  B2 --> X1([KẾT THÚC]):::mo
  D4 -- "Cần sửa" --> B3["Quản đốc sửa kế hoạch<br/>(chỉ khi chưa duyệt)"]:::tv
  B3 --> A2
  D4 -- "Duyệt" --> B4["Trạng thái ĐÃ DUYỆT<br/>ghi người duyệt + ngày duyệt"]:::ht
  B4 --> X2([KẾT THÚC<br/>Sẵn sàng phát lệnh sản xuất]):::mo

  classDef mo fill:#0f172a,stroke:#0f172a,color:#ffffff
  classDef mh fill:#dbeafe,stroke:#2563eb,color:#0f172a
  classDef tv fill:#ffffff,stroke:#2563eb,color:#0f172a
  classDef qd fill:#fef9c3,stroke:#ca8a04,color:#0f172a
  classDef loi fill:#fee2e2,stroke:#dc2626,color:#0f172a
  classDef ht fill:#f1f5f9,stroke:#475569,color:#0f172a
```

#### Luồng 3 — Nghiệm thu lệnh sản xuất qua QC (US-QD-05, QC-03)

```mermaid
---
title: "Luồng 3 — Nghiệm thu lệnh sản xuất qua QC (US-QD-05, QC-03)"
---
flowchart TD
  S([BẮT ĐẦU<br/>Lệnh LS-xxxx: CHƯA THỰC HIỆN]):::mo --> A1["Quản đốc mở lệnh, nhập số đã làm"]:::tv
  A1 --> D1{"0 ≤ số đã làm<br/>≤ số yêu cầu?"}:::qd
  D1 -- "Sai" --> E1["Báo 'Số lượng đã làm phải từ 0<br/>đến số lượng yêu cầu'"]:::loi
  E1 --> A1
  D1 -- "Đúng" --> D2{"Làm đủ số<br/>yêu cầu?"}:::qd
  D2 -- "Chưa" --> H1["Lệnh: ĐANG THỰC HIỆN"]:::ht
  H1 --> A1
  D2 -- "Đủ" --> H2["Lệnh: CHỜ QC<br/>(không tự hoàn thành)"]:::ht
  H2 --> Q1["QC lập phiếu kiểm ĐẦU RA, gắn lệnh"]:::mh
  Q1 --> Q2["Nhập từng dòng: đạt / sửa lại / huỷ,<br/>chọn kết luận phiếu"]:::tv
  Q2 --> D3{"đạt + sửa lại + huỷ<br/>= số kiểm tra?"}:::qd
  D3 -- "Sai" --> E3["Báo 'Dòng n: đạt + sửa lại + huỷ<br/>phải bằng số kiểm tra'"]:::loi
  E3 --> Q2
  D3 -- "Đúng" --> H3["Cộng đạt / huỷ của các phiếu ĐÃ KẾT LUẬN<br/>vào lệnh (hàng sửa lại chỉ tính một lần)"]:::ht
  H3 --> D4{"đạt + huỷ<br/>≥ số đã làm?"}:::qd
  D4 -- "Chưa — còn hàng sửa lại" --> R1["Tổ sửa hàng, QC lập phiếu KIỂM LẠI"]:::tv
  R1 --> Q2
  D4 -- "Đủ" --> H4["Lệnh: HOÀN THÀNH"]:::ht
  H4 --> X1([KẾT THÚC]):::mo

  classDef mo fill:#0f172a,stroke:#0f172a,color:#ffffff
  classDef mh fill:#dbeafe,stroke:#2563eb,color:#0f172a
  classDef tv fill:#ffffff,stroke:#2563eb,color:#0f172a
  classDef qd fill:#fef9c3,stroke:#ca8a04,color:#0f172a
  classDef loi fill:#fee2e2,stroke:#dc2626,color:#0f172a
  classDef ht fill:#f1f5f9,stroke:#475569,color:#0f172a
```


---

## Bước 5 — Thiết kế module & đặc tả chức năng Input – Processing – Output

> Theo khung *"6 bước triển khai dự án phần mềm"* của GVHD: (1) gom User Stories theo đối tượng dữ liệu thành module,
> (2) mỗi chức năng ghi rõ **Input → Processing → Output**, (3) module độc lập cao, phụ thuộc thấp.
>
> Đặc tả này là **bản thiết kế cho bản đồ án (SQL Server)** — đã gồm các chỗ sửa 🔧 phát hiện ở Bước 3.
> Tên bảng / cột theo `sql/schema.sql`; API giữ nguyên đường dẫn của bản đang chạy để tái dùng giao diện React.

---

### 0. Quy ước chung cho mọi chức năng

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

### 1. Kiến trúc module

#### 1.1 Gom story thành module

| Module | Đối tượng dữ liệu (bảng) | Story | Số chức năng |
|---|---|---|:-:|
| **MOD-1 Xác thực & Người dùng** | `NguoiDung` | US-CH-01, CH-02, AD-01, AD-02 | 6 |
| **MOD-2 Danh mục** | `HangHoa`, `Kho`, `ToSanXuat`, `DoiTac`, `CauHinhHeThong` | US-AD-04, AD-05, AD-07 *(16/11)* | 6 |
| **MOD-3 BOM & Kế hoạch (MRP)** | `DinhMucBOM(_ChiTiet)`, `KeHoachSanXuat`, `KHSX_ThanhPham`, `KHSX_VatTu`, `KHSX_NhuCau` | US-QD-01, QD-02, QD-03, AD-03, QD-07 *(16/11)* | 6 |
| **MOD-4 Sản xuất & Chất lượng** | `LenhSanXuat`, `LenhSX_SanPham`, `KiemTraChatLuong`, `QC_ChiTiet`, `QC_PhieuKhoSinhRa` | US-QD-04, QD-05, QC-01…05 | 6 |
| **MOD-5 Kho & Phiếu đề nghị** | `TonKho`, `TheKho`, `PhieuNhapXuat(_ChiTiet)`, `PhieuDeNghi(_ChiTiet)` | US-TK-01…05, QD-06, TT-01, TT-02 *(v6)*, AD-06 *(v7)*, TK-06 *(16/11)* | 9 |
| **MOD-6 Báo cáo** | *chỉ đọc* `TonKho`, `TheKho`, `HangHoa` (+ `LenhSanXuat`, `PhieuDeNghi` cho F6.4) | US-CH-03, TT-03 *(v6)* | 4 |
| | | **31 story** | **37** |

#### 1.2 Phụ thuộc giữa module (Low Coupling)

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

#### 1.3 Ánh xạ mã nguồn

| Module | Route | Controller | Dịch vụ dùng chung |
|---|---|---|---|
| MOD-1 | `routes/authRoutes.js` | `authController.js` | `middleware/authMiddleware.js` |
| MOD-2 | `hangHoaRoutes`, `khoRoutes`, `toSanXuatRoutes`, `doiTacRoutes`, `cauHinhRoutes` | cùng tên | — |
| MOD-3 | `bomRoutes`, `khsxRoutes` | `bomController`, `khsxController` | `services/mrpService.js` (bóc tách, đã cam kết) — gọi hàm SQL `fn_BocTachBOM`, `fn_DaCamKet` |
| MOD-4 | `lenhSanXuatRoutes`, `qaqcRoutes` | `lenhSanXuatController`, `qaqcController` | `services/dongBoQC.js`, `services/hangTraLai.js` |
| MOD-5 | `phieuNhapXuatRoutes`, `phieuDeNghiRoutes` | `phieuNhapXuatController`, `phieuDeNghiController` | **`services/khoService.js`** (F5.0), `services/giaVon.js` |
| MOD-6 | `tonKhoRoutes`, `dashboardRoutes` | `tonKhoController`, `dashboardController` | — |

---

### MOD-1 · Xác thực & Người dùng

#### F1.1 Đăng nhập
`POST /api/auth/login` · Quyền: công khai, giới hạn **100 lần / 15 phút / địa chỉ IP** · Story: US-CH-01

- **Input:** `{ email, matKhau }` — email đúng định dạng; mật khẩu 6–128 ký tự.
- **Processing:**
  1. Kiểm định dạng (validator) → sai thì 400.
  2. `SELECT … FROM NguoiDung WHERE email = @email`.
  3. Không có dòng **hoặc** `bcrypt.compare(matKhau, matKhau_bam)` sai → 401 với **cùng một** thông báo (không lộ email có tồn tại).
  4. `trangThai = 'TamKhoa'` → 401 *"Tài khoản của bạn đã bị khóa"*. *(Kiểm sau bước so mật khẩu → người lạ không dò được email nào bị khoá.)*
  5. Ký JWT chứa `{ id }`, hạn **30 ngày**, khoá `JWT_SECRET` trong `.env`.
- **Output:** `200 { id, maNhanVien, hoTen, email, vaiTro, token }` · `400` · `401` *"Email hoặc mật khẩu không hợp lệ"* / *"Tài khoản của bạn đã bị khóa"* · `429` *"Đăng nhập quá nhiều lần, vui lòng thử lại sau."*

#### F1.2 Đổi mật khẩu & cập nhật họ tên
`PUT /api/auth/doi-mat-khau`, `PUT /api/auth/profile` · Quyền: mọi người đã đăng nhập (chỉ sửa **chính mình**, `id` lấy từ token) · Story: US-CH-02

- **Input:** `{ matKhauCu, matKhauMoi }` · hoặc `{ hoTen }` (1–100 ký tự).
- **Processing:**
  1. Thiếu ô nào → 400. `matKhauMoi` < 6 ký tự → 400.
  2. Đọc bản băm hiện tại theo `req.user.id`; `bcrypt.compare(matKhauCu)` sai → 400.
  3. Băm `matKhauMoi` bằng **bcrypt, salt 10** → `UPDATE NguoiDung SET matKhau = @bam, updatedAt = SYSDATETIME()`.
- **Output:** `200 { message: "Đổi mật khẩu thành công" }` · `200 { hoTen }` · `400` *"Mật khẩu cũ không đúng"* / *"Mật khẩu mới phải có ít nhất 6 ký tự"* / *"Vui lòng nhập mật khẩu cũ và mật khẩu mới"*

#### F1.3 Tạo tài khoản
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

#### F1.4 Danh sách & sửa tài khoản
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

#### F1.5 Khoá / mở khoá tài khoản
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

#### F1.6 Middleware bảo vệ & phân quyền *(dùng chung, không phải API)*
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

### MOD-2 · Danh mục

#### F2.1 Quản lý hàng hoá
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

#### F2.2 Import giá vốn định mức từ CSV
`POST /api/hanghoa/import-gia` · Quyền: `ADMIN` · Story: US-AD-04 AC2, AC5

- **Input:** `{ items: [{ maHangHoa, giaVon }] }` — giao diện đọc file CSV bằng **parser đúng chuẩn RFC 4180** (hiểu ngoặc kép, dấu phẩy trong ô) 🔧, gửi kèm số dòng gốc.
- **Processing:**
  1. `items` rỗng / không phải mảng → 400.
  2. Từng dòng: `maHangHoa` trống, hoặc `giaVon` không phải số, hoặc < 0, hoặc dạng `15.000` (dấu chấm phân cách nghìn — máy hiểu thành 15),
     hoặc mã lặp lại trong file → đưa vào `dongLoi` kèm số dòng và lý do 🔧 *(bản đang chạy bỏ qua âm thầm)*. Giao diện gửi **mọi** dòng (kể cả dòng lỗi) để báo cáo do máy chủ lập.
  3. Dòng hợp lệ: `UPDATE HangHoa SET giaVon = @gia WHERE maHangHoa = @ma`; 0 dòng bị ảnh hưởng → đưa vào `notFound`.
  4. Toàn bộ trong **một transaction** — file lỗi giữa chừng không để lại nửa vời.
- **Output:** `200 { message: "Đã cập nhật N mã hàng.", updated, notFound: [ma…], dongLoi: [{ dong, ma, lyDo }] }` · `400`

#### F2.3 Danh mục kho, tổ sản xuất, đối tác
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

#### F2.4 Cấu hình thông tin công ty
`GET /api/cauhinh` (mọi vai trò) · `PUT /api/cauhinh` (`ADMIN`) · Story: US-AD-05 AC2

- **Input:** `{ tenCongTy, maSoThue, diaChi, soDienThoai, email, website, logo }` — `logo` là URL hoặc ảnh base64 (thân request tối đa 1 MB).
- **Processing:** bảng **chỉ có 1 dòng** (`CK_CauHinh_singleton`: `Id = 1`). GET: chưa có dòng → `INSERT` giá trị mặc định rồi trả về. PUT: `UPDATE … WHERE Id = 1`, ghi `nguoiCapNhat`.
  `logo` chỉ nhận chuỗi rỗng, URL `http(s)://` hoặc `data:image/…;base64,` — chặn chuỗi lạ (vd `javascript:`) lọt vào thẻ `<img>` của phiếu in.
- **Output:** `200 { …cấu hình }` · `400` (quá 1 MB / sai định dạng) *"Logo phải là đường dẫn http(s) hoặc ảnh base64 (data:image/…)"*

#### F2.5 Thông tin hệ thống
`GET /api/cauhinh/system-info` · Quyền: `ADMIN` · Story: US-AD-05

- **Input:** —
- **Processing:** đọc phiên bản ứng dụng (`package.json`), phiên bản SQL Server, số bản ghi các bảng chính. **Không** trả tên đăng nhập / mật khẩu CSDL, `JWT_SECRET`.
- **Output:** `200 { phienBan, nodeVersion, moiTruong, uptimeGiay, thoiGianServer, csdl: { ketNoi, ten, mayChu, phienBanSQLServer, banSQLServer }, soLieu: { nguoiDung, hangHoa, kho, toSanXuat, doiTac, phieuNhapXuat, phieuDeNghi } }`

---

#### F2.6 Nạp danh mục hàng hoá từ Excel *(16/11)*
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

### MOD-3 · BOM & Kế hoạch sản xuất (MRP)

#### F3.1 Lưu định mức BOM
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

#### F3.2 Bóc tách nhu cầu vật tư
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

#### F3.3 Xem / lưu / sửa kế hoạch sản xuất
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

#### F3.4 Duyệt / huỷ kế hoạch — máy trạng thái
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

#### F3.5 Xoá kế hoạch
`DELETE /api/khsx/:id` · Quyền: `ADMIN, QUAN_DOC` · Story: US-QD-03 AC4

- **Input:** `:id`.
- **Processing:** trạng thái `DA_DUYET` / `HOAN_THANH` → 400. Đã có lệnh sản xuất trỏ tới (`LenhSanXuat.keHoachId`) → CSDL chặn FK → 400.
  Còn lại: `DELETE KeHoachSanXuat` — các bảng con xoá theo `ON DELETE CASCADE`. Mã đã cấp **không tái sử dụng** (sequence).
- **Output:** `200 { message: "Đã xóa kế hoạch sản xuất thành công" }` · `400` *"Không thể xóa kế hoạch đã duyệt hoặc hoàn thành"* /
  *"Kế hoạch đã có lệnh sản xuất — không xoá được"* · `404`

---

#### F3.6 Nạp định mức BOM từ Excel *(16/11)*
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

### MOD-4 · Sản xuất & Kiểm tra chất lượng

#### F4.1 Phát lệnh / sửa lệnh sản xuất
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

#### F4.2 Cập nhật tiến độ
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

#### F4.3 Đổi trạng thái lệnh bằng tay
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

#### F4.4 Lập / sửa / xoá phiếu kiểm tra chất lượng (đầu vào, xuất kho, đầu ra)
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

#### F4.5 Đồng bộ kết quả QC vào lệnh *(dịch vụ nội bộ — không có API)*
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

#### F4.6 Xử lý hàng NVL trả lại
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

### MOD-5 · Kho & Phiếu đề nghị

#### F5.0 Ghi một biến động kho *(dịch vụ lõi — điểm ghi kho DUY NHẤT)*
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

#### F5.1 Lập phiếu nhập / xuất kho trực tiếp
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

#### F5.2 Lập / sửa / xoá phiếu đề nghị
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

#### F5.3 Duyệt phiếu đề nghị
`PUT /api/phieudenghi/:id/duyet` · Quyền: `ADMIN, THU_KHO` 🔧 · Story: US-TK-03 AC1, AC3, AC5

- **Input:** `{ danhSachHang: [{ thucXuat, donGia? }] }` — theo thứ tự dòng của phiếu; `thucXuat` ≥ 0; `donGia` > 0 bắt buộc với phiếu `NHAP_NVL` 🔧.
- **Processing:** transaction, khoá phiếu. Phiếu không `CHO_DUYET` → 400. `NHAP_NVL` có dòng thiếu đơn giá → 400. Ghi `thucXuat` (và `donGia`) từng dòng;
  **kiểm lại hạn mức** (F5.2 bước 4–5) với số thực xuất; `trangThai = 'DA_DUYET'`, `nguoiDuyet`, `ngayDuyet`. **Tồn kho chưa đổi.**
  Giao diện: Thủ kho gõ thực xuất / đơn giá ngay trong màn chi tiết phiếu lúc bấm *Duyệt* (bản gốc ghi trong form sửa — mà sửa chỉ dành cho phiếu chờ duyệt).
- **Output:** `200 { …phieu }` · `400` *"Phiếu không ở trạng thái chờ duyệt"* / *"Dòng n: phiếu nhập NVL bắt buộc nhập đơn giá lớn hơn 0"* / lỗi hạn mức · `403` · `404`

#### F5.4 Từ chối phiếu đề nghị
`PUT /api/phieudenghi/:id/tuchoi` · Quyền: `ADMIN, THU_KHO` 🔧 · Story: US-TK-03 AC2, AC4

- **Input:** `{ lyDo? }`.
- **Processing:** phiếu `HOAN_THANH` → 400; đã `TU_CHOI` → 400; còn lại → `TU_CHOI`, ghi người + ngày xử lý, nối *"Từ chối: <lý do>"* vào ghi chú.
  Phiếu bị từ chối **không còn tính** vào hạn mức trả lại / xuất bù.
- **Output:** `200 { …phieu }` · `400` *"Không thể từ chối phiếu đã hoàn thành"* / *"Phiếu đã bị từ chối"* · `403` · `404`

#### F5.5 Hoàn tất phiếu đề nghị — ghi kho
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

#### F5.6 Theo dõi phiếu xuất / phiếu trả lại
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

#### F5.7 Huỷ phiếu nhập / xuất kho lập sai bằng phiếu đảo *(v7 — 04/11)*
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

#### F5.8 Kiểm kê — điều chỉnh tồn kho *(16/11)*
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

### MOD-6 · Báo cáo *(chỉ đọc)*

#### F6.1 Tồn kho hiện tại
`GET /api/tonkho` · Quyền: 4 vai trò văn phòng (`vanPhong` — tổ trưởng 403) · Story: US-CH-03 AC3

- **Input:** `?keyword=&loaiHangHoa=&duoiToiThieu=1&page=&limit=` — không có `page` → trả mảng (cùng quy ước các danh sách khác).
- **Processing:** `HangHoa LEFT JOIN TonKho` — mặt hàng chưa từng nhập cũng hiện (tồn 0); trả **tách** tồn thường và tồn cách ly;
  đánh dấu `duoiToiThieu` khi `tonToiThieu > 0` và tồn thường < tồn tối thiểu (bản gốc tô đỏ cứng "vật tư < 50" 🔧). Sắp theo loại, mã.
- **Output:** `200 [{ hangHoaId, hangHoa: { id, maHangHoa, tenHangHoa, donViTinh, loaiHangHoa, tonToiThieu }, soLuong, donGiaBinhQuan, giaTriTon,
  soLuongCachLy, giaTriCachLy, viTri, duoiToiThieu }]` · có `page` → `{ data, total, page, pages }`.
  Giữ hình dạng giao diện đang dùng (`item.hangHoa.maHangHoa`) — D4.

#### F6.2 Thẻ kho một mặt hàng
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

#### F6.3 Báo cáo nhập – xuất – tồn theo kỳ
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

#### F6.4 Tiến độ tổ *(v6 — trả lời Q3)*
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

### 7. Ma trận truy vết Story → Chức năng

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

### 8. Thay đổi CSDL phát sinh khi đặc tả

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

---

## Phụ lục A — Kết quả rà soát tự động

> Sinh bởi `srs/build-srs.mjs` khi ghép tài liệu. ❌ LỖI = phải sửa trước khi code · ⚠️ CẢNH BÁO = đã xem xét, cách xử lý ở **Phần 0 mục 0.4**.

| Mục kiểm tra | Kết quả | Chi tiết |
|---|:-:|---|
| R1. Mỗi story có cả AC happy lẫn AC error | ✅ ĐẠT | 31/31 story đủ cả hai loại |
| R2. Số story / AC khai báo khớp số đếm | ✅ ĐẠT | 31 story · 155 AC (68 happy · 87 error) |
| R3. Mọi story đều có chức năng hiện thực (ma trận truy vết) | ✅ ĐẠT | 31/31 story được truy vết |
| R4. Chức năng (F) đặc tả đủ và không thừa | ✅ ĐẠT | 37 chức năng, tất cả đều được dùng |
| R5. Ghi chú "Story:" trong chức năng khớp ma trận | ✅ ĐẠT |  |
| R6. Use case dẫn chiếu tồn tại | ✅ ĐẠT | 15 use case trong M0 |
| R7. Bảng CSDL của các module khớp schema.sql | ✅ ĐẠT | 24 bảng (23 nghiệp vụ + DanhMucMa) |
| R8. API nêu trong story có đặc tả I-P-O | ✅ ĐẠT |  |
| R9. API trong SRS có route ở bản đang chạy, hoặc được đánh dấu 🔧 là API mới | ✅ ĐẠT | 61 API giữ nguyên đường dẫn; API mới: F1.4: PUT /api/auth/users/:p, F2.6: POST /api/hanghoa/import, F4.1: PUT /api/lenhsx/:p, F4.4: DELETE /api/qaqc/:p, F5.2: DELETE /api/phieudenghi/:p, F5.7: POST /api/phieunhapxuat/:p/huy, F5.8: POST /api/tonkho/kiem-ke, F6.4: GET /api/dashboard/tien-do-to |
| R10. Route ở bản đang chạy mà SRS không đặc tả đều đã có quyết định | ✅ ĐẠT | 5 route ngoài phạm vi, đã ghi quyết định ở Phần 0 mục 0.4 |
| R14. Tiến độ: API đã hiện thực trên bản SQL Server (`backend/app.js`) | ✅ ĐẠT | 69/69 API — MOD-1: 8/8 · MOD-2: 21/21 · MOD-3: 11/11 · MOD-4: 11/11 · MOD-5: 14/14 · MOD-6: 4/4 |
| R11. Thông báo lỗi trong AC có ở đầu ra của chức năng | ✅ ĐẠT |  |
| R12. Số liệu CSDL trong tài liệu khớp schema.sql / test_schema.sql | ✅ ĐẠT | 24 bảng · 46 FK · 51 CHECK · 52 ca kiểm thử |
| R13. File được dẫn chiếu tồn tại hoặc đã khai báo "sẽ tạo" | ✅ ĐẠT |  |


---

## Phụ lục B — Khung CSDL (đọc từ `sql/schema.sql`)

> 24 bảng · 46 khoá ngoại · 51 ràng buộc CHECK. Kiểu dữ liệu, ràng buộc và chú thích từng cột: `sql/schema.sql` (nguồn duy nhất) và `M0-tu-dien-du-lieu.md`.

| Bảng | Số cột | Tham chiếu tới (FK) |
|---|:-:|---|
| `ToSanXuat` | 7 | — |
| `NguoiDung` | 10 | ToSanXuat |
| `Kho` | 8 | — |
| `DoiTac` | 11 | — |
| `HangHoa` | 14 | ToSanXuat |
| `CauHinhHeThong` | 11 | NguoiDung |
| `DinhMucBOM` | 6 | HangHoa |
| `DinhMucBOM_ChiTiet` | 5 | DinhMucBOM, HangHoa |
| `KeHoachSanXuat` | 10 | ToSanXuat, NguoiDung |
| `KHSX_ThanhPham` | 4 | KeHoachSanXuat, HangHoa |
| `KHSX_VatTu` | 8 | KeHoachSanXuat, HangHoa |
| `KHSX_NhuCau` | 4 | KeHoachSanXuat, HangHoa |
| `LenhSanXuat` | 11 | KeHoachSanXuat, ToSanXuat, NguoiDung |
| `LenhSX_SanPham` | 8 | LenhSanXuat, HangHoa |
| `PhieuNhapXuat` | 13 | NguoiDung, ToSanXuat, PhieuNhapXuat |
| `PhieuNhapXuat_ChiTiet` | 9 | PhieuNhapXuat, HangHoa |
| `TonKho` | 10 | HangHoa |
| `TheKho` | 16 | HangHoa, PhieuNhapXuat, NguoiDung |
| `PhieuDeNghi` | 22 | PhieuDeNghi, ToSanXuat, Kho, NguoiDung |
| `PhieuDeNghi_ChiTiet` | 10 | PhieuDeNghi, HangHoa |
| `KiemTraChatLuong` | 14 | NguoiDung, LenhSanXuat, PhieuDeNghi, DoiTac |
| `QC_ChiTiet` | 11 | KiemTraChatLuong, HangHoa |
| `QC_PhieuKhoSinhRa` | 2 | KiemTraChatLuong, PhieuNhapXuat |
| `DanhMucMa` | 6 | — |
