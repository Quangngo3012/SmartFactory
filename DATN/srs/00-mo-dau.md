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

<!-- MUC-LUC -->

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
