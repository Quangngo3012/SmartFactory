# Tổng kết bàn giao — Đồ án tốt nghiệp QLSX (cập nhật 2026-11-02)

> Đọc file này + `DATN/TASKS.md` khi bắt đầu phiên mới. `CLAUDE.md` (thư mục gốc SmartFactory) tự nạp `DATN/SYSTEM-PROMPT.md`;
> nghiệp vụ đầy đủ ở `DATN/SRS.md`.

---

## 1. Mục tiêu dự án

**Đồ án tốt nghiệp CNTT – ĐH Lạc Hồng (năm học 2025–2026)**
- Sinh viên: **Ngô Quang**
- GVHD: **Nguyễn Minh Phúc**
- Tên đề tài: **"Xây dựng ứng dụng Web quản lý sản xuất và kho cho Doanh Nghiệp"**
  (triển khai thực tế tại Công ty TNHH Gia Thái DOCTORLOAN — xưởng lưng ghế composite, đệm PU, túi simili)
- Nền tảng: dùng chính hệ thống **SmartFactory** đang chạy thật (MongoDB) → **chuyển sang SQL Server**:
  giữ Node.js/Express 5 + React 19, thay Mongoose bằng **Sequelize ORM**, mảng lồng → bảng con + khoá ngoại.
- Kế hoạch 15 tuần (theo thuyết minh): T1–2 khảo sát + thuyết minh · T3–4 phân tích thiết kế, CSDL ·
  T5–6 dựng nền + đăng nhập/phân quyền · T7 danh mục · T8–9 BOM/KHSX/MRP · T10 lệnh SX + QC ·
  T11–12 kho, giá vốn, phiếu đề nghị, báo cáo · T13 kiểm thử, triển khai · T14–15 báo cáo, slide, bảo vệ.
  → **Đúng / trước kế hoạch**: xong toàn bộ hồ sơ phân tích T3–4 (B1–B5 + SRS + system prompt); kế tiếp là code (T5–6).

## 2. Vị trí thư mục (QUAN TRỌNG)

| Thư mục | Vai trò |
|---|---|
| `D:\2. MYDATA\QLSX\SmartFactory\` | **Bản ĐỒ ÁN** — làm mọi việc đồ án ở đây. Có git (`main`, **chưa có commit nào**). |
| `D:\2. MYDATA\QLSX\Xưởng GT\` | **App THẬT xưởng đang dùng** (MongoDB Atlas, backend cổng **5001**, frontend 5173). Chỉ sửa khi vá lỗi app thật. |
| `Xưởng GT\DATN\` | Bản tài liệu cũ — README có ghi chú ⛔ "không sửa ở đây". Nội dung SQL giống bản mới. |
| `D:\1. HỌC\TỐT NGHIỆP\` | Biểu mẫu trường: M02 (trình bày báo cáo, báo cáo tiến độ), M03 (thuyết minh), bìa chính/phụ, danh mục hình/từ viết tắt, template slide .pptx, PDF báo cáo tham khảo |

`SmartFactory` = copy `backend`, `frontend`, `DATN`, `docs`, `CLAUDE.md` từ app thật; **cố ý KHÔNG copy `backend/.env`**
(chứa chuỗi kết nối MongoDB Atlas của xưởng) → bản đồ án không thể ghi vào dữ liệu thật.

## 3. Đã hoàn thành

### 3.1 Thủ tục
- **Thuyết minh đề tài M03** — `DATN/M03_Thuyết minh đề tài_QLSX Gia Thái.docx` + `.pdf`, dựng theo mẫu Word của
  trường với nội dung từ PDF SV tự soạn. 5 trang; mục 6 sang trang mới để bảng kế hoạch + chữ ký nằm trọn trang 4.
  **Còn:** ghi ngày, ký, xin chữ ký thầy Phúc, scan nộp; cập nhật Google Sheet lớp "PTUD_M4_Tổng hợp thuyết minh đề tài"
  (link trong mẫu M03). Chính tả gợi ý: "Doanh Nghiệp" → "doanh nghiệp" (đang giữ như PDF của SV).

### 3.2 Thiết kế CSDL SQL Server — `DATN/sql/` + `DATN/DATABASE.md`
- Máy dev: **SQL Server 2019 Express** `.\SQLEXPRESS`, database **`SmartFactory`** (collation Vietnamese_CI_AS).
- `schema.sql` v3: **24 bảng (23 nghiệp vụ + `DanhMucMa`) · 37 FK · 46 CHECK**, đối chiếu đủ từng model Mongoose.
  v3 (2026-10-18) thêm S1 sinh mã bằng SEQUENCE (`sp_SinhMa`, `sp_DongBoSequence`), S2 cột đơn giá phiếu đề nghị, S3 `fn_VongLapBOM`.
  Đưa quy tắc nghiệp vụ xuống CSDL: tồn không âm; thẻ kho liên hoàn (`tonSau = tonTruoc ± SL`); 1 BOM hiệu lực /
  thành phẩm (filtered unique index); cấu hình singleton (`Id = 1`); QC chỉ ĐẦU RA mới gắn lệnh SX; phiếu trả lại
  bắt buộc phiếu gốc + lý do; `soLuongLoi = sửa + huỷ + trả NCC`…
- `bom_mrp.sql`: bóc tách BOM đa cấp bằng **CTE đệ quy** (`fn_BocTachBOM`, `fn_LamTronTheoDVT`, `fn_DaCamKet`,
  `fn_NhuCauVatTu`) — bản SQL của `khsxController.js`, có chống vòng lặp.
- `sample_data.sql`: dữ liệu mẫu trích từ dữ liệu thật (lưng ghế 90/135, BOM 2 cấp) + kịch bản tồn khả dụng
  (KH2 phải mua 88 kg keo).
- `test_schema.sql`: **43/43 ca kiểm thử đạt** (tự ROLLBACK; ca 27–36 cho S1–S3, ca 37–38 cho S5 — v4, ca 39–43 cho S4 — v5, 2026-11-02).
  v5: kho / tổ là khoá ngoại → **44 FK · 48 CHECK**.
- Chạy: **`DATN/sql/chay-sql.ps1`** (thay sqlcmd — máy dev mất ODBC Driver 17 từ khoảng 10/2026), hoặc trong `backend`:
  `npm run db:test` (tạo lại CSDL kiểm thử) · `npm run db:kiemthu` (43/43 ca). Cách dùng: `DATN/DATABASE.md`.

### 3.3 M0 – Phân tích thiết kế (xong 2026-10-06)
- `DATN/M0-phan-tich-thiet-ke.md`: khảo sát hiện trạng, yêu cầu chức năng/phi chức năng, 4 tác nhân,
  **ma trận phân quyền** (lấy từ `backend/routes`), 14 use case UC01–UC14, đặc tả chi tiết **UC01 Đăng nhập,
  UC07 Lập KH & MRP, UC10 Nghiệm thu QC, UC13 Hoàn tất phiếu đề nghị**.
- `DATN/M0-tu-dien-du-lieu.md`: từ điển dữ liệu 23 bảng (sinh tự động).
- **16 sơ đồ** ảnh PNG/SVG trong `DATN/diagrams/out/` (sẵn chèn Word):
  - ERD: `erd-0-tong-quat` (bố cục ELK, chỉ tên bảng) + `erd-1..4` theo phân hệ (đủ cột)
  - Use-case: `uc-0-tong-quat` + `uc-1..4` (Quản trị, Quản đốc, Thủ kho, QA/QC)
  - Hoạt động: `hd-1..5` (KH/MRP, lệnh SX/QC, phiếu đề nghị, nhập mua/giá vốn, hàng lỗi trả lại)
  - Kiến trúc: `kt-kien-truc`
  - Xuất lại: `node DATN/diagrams/gen-erd.mjs` (ERD + từ điển, đọc từ CSDL) rồi `node DATN/diagrams/server.mjs`
    → mở http://localhost:5600 (preview server tên `diagrams` trong `.claude/launch.json`; cần Internet).
    Hướng dẫn: `DATN/diagrams/README.md`.

### 3.4 Hồ sơ theo khung "6 bước" của GVHD (2026-10-12 → 10-26)
- `B1` ý tưởng + 7 chỉ số K1–K7 + khả thi · `B2` actor – behavior · `B3` **23 story / 107 AC** · `B4` 4 user flow (`diagrams/uf-*`) ·
  `B5` **6 module / 32 chức năng I-P-O** + ma trận truy vết + thay đổi CSDL S1–S4.
- **B6 Khâu 2 — `SRS.md`** (2026-10-26): **sinh tự động**, không sửa tay — sửa `srs/00-mo-dau.md` hoặc B1–B5 rồi chạy
  `node DATN/srs/build-srs.mjs`. Script rà soát 13 tiêu chí (truy vết story ↔ chức năng ↔ API ↔ route thật ↔ bảng CSDL, thông báo lỗi
  AC có trong đặc tả, số liệu CSDL…) — hiện **0 lỗi, 0 cảnh báo**; đã thử cố tình làm sai, script bắt được.
  Phần 0 của SRS (viết tay): quyết định **D1–D11**, **10 xung đột đã xử lý X1–X10**, mặc định tạm **Q1–Q4, S4**, Definition of Done.
- **B6 Khâu 3 — `SYSTEM-PROMPT.md`**: vai trò, tech stack + schema cố định, quy tắc code, quy trình 1 module, ranh giới an toàn.
  `CLAUDE.md` của SmartFactory viết lại để **nạp file này** (`@DATN/SYSTEM-PROMPT.md`); mô tả MongoDB cũ → `docs/CLAUDE-ban-goc-mongodb.md`.
- Quyết định đáng nhớ: **D4** JSON trả `id` (bỏ `_id`), giữ đường dẫn API, sửa giao diện theo từng module · **D5** cổng **5002 / 5175** ·
  **Q1** phát lệnh KHÔNG giải phóng giữ chỗ — kế hoạch giữ `DA_DUYET` tới khi lệnh `HOAN_THANH`.
- Rà soát phát hiện: app thật **không có API sửa tài khoản** (`PUT /api/auth/users/:id`) → không đổi được vai trò; bản đồ án thêm mới (F1.4 🔧).

### 3.5 Sửa lỗi trên app THẬT (`Xưởng GT`) trong các phiên trước
- Backend chuyển cổng **5000 → 5001** (5000 bị camera PC-NVR `Challenge.exe` chiếm).
- **Lỗi tồn khả dụng lệch cấp** (đã sửa + test 51/51 unit, 16/16 integration): server tự bóc tách 2 cấp
  `nhuCauCap1` / `nhuCauNVLGoc` mỗi lần lưu kế hoạch; `daCamKet` + tab Tổng hợp chỉ cộng bảng cùng cấp;
  đã backfill 4 KH đang mở (`seeder/backfillNhuCauHaiCap.js`). Bản SQL có bảng tương ứng `KHSX_NhuCau`.
- Xoá 4 dòng nhập trùng ở BOM "Phôi đệm sơ sinh" (backup `backend/seeder/backups/`). BOM "Túi simili Combo gối"
  trùng dòng là **cố ý** — không xoá; khi chuyển SQL thì gộp cộng dồn.

## 4. Quy tắc / quyết định đã thống nhất

- **Model người dùng tên `NguoiDung`** (không phải User). 4 vai trò: `ADMIN`, `THU_KHO`, `QUAN_DOC`, `QA_QC`.
- **Tồn khả dụng** = tồn − đã cam kết (KH `CHO_DUYET` + `DA_DUYET`), cộng **cùng cấp** bóc tách;
  `cần mua = max(0, cần − khả dụng)`; **làm tròn theo ĐVT đúng một lần ở cuối**, không làm tròn trong đệ quy.
- **Giá vốn bình quân gia quyền liên hoàn** (`utils/giaVon.js`): đơn giá 4 số lẻ, tiền 2 số lẻ;
  `NHAP_MUA` bắt buộc đơn giá > 0; xuất không đổi đơn giá BQ.
- **Kho có 2 ô tồn**: thường (`soLuong`) và cách ly (`soLuongCachLy`); 2 đường ghi kho
  (`phieuNhapXuatController.createPhieu` và `utils/khoService.ghiBienDongKho`) — sửa logic kho phải vá cả hai.
- **Lệnh SX chỉ HOÀN THÀNH khi QC kết luận** (`đạt + huỷ ≥ đã làm`); "sửa lại" là trạng thái tạm.
- Kiểu dữ liệu SQL: số lượng/đơn giá `DECIMAL(18,4)`, tiền `DECIMAL(18,2)`, chuỗi `NVARCHAR`;
  `createdAt`/`updatedAt` khớp mặc định Sequelize.
- Script dữ liệu theo quy ước `seeder/`: chạy thử mặc định, `--apply` mới ghi, sao lưu trước khi sửa dữ liệu thật.
- **Trung thực học thuật**: nhiều code do AI viết → mỗi module phải kèm giải thích "vì sao" để SV bảo vệ được.

### Bẫy kỹ thuật đã gặp
- `sqlcmd` **hỏng** (thiếu ODBC Driver 17, báo "Data source name not found") → dùng `chay-sql.ps1`. Script SQL vẫn phải
  `SET QUOTED_IDENTIFIER ON` (có filtered index). File `.ps1` phải lưu **UTF-8 có BOM** (PowerShell 5.1 đọc file không BOM theo ANSI
  → vỡ tiếng Việt); `param` có `[Parameter()]` thì phải `PositionalBinding = $false`, không thì tên file bị gán nhầm vào tham số khác.
- Sequelize + `DATETIME2` mặc định `SYSDATETIME()`: phải `timezone: '+07:00'` + `useUTC: false`, không thì lệch 7 tiếng.
- **Sequelize: KHÔNG dùng chung một object khai báo cho nhiều cột** — Sequelize ghi `field` vào object → các cột trỏ về một cột
  (đã gặp: import giá vốn ghi đè `tonToiThieu`). Dùng hàm trả object mới; `tests/nen.test.js` tự bắt lỗi "2 thuộc tính cùng cột".
- Khung xem trước bị ẩn → `computer` (phím / click) báo lỗi; thao tác thử bằng `form_input` + `javascript_tool` (`requestSubmit()`,
  giả lập chọn file bằng `DataTransfer`).
- **SQL Server 2019 bản gốc (15.0.2000.5) inline scalar UDF sai** (`ROUND(2.1,4)` ra 2.0) → hàm dùng
  `WITH INLINE = OFF`; nên cài Cumulative Update mới nhất (SV tự cài).
- Chú thích T-SQL chứa `/*` lồng (vd `models/*.js`) làm hỏng script.
- Viết file qua heredoc Bash bị **mất dấu `\`** (đường dẫn Windows, regex) → dùng Edit/Write hoặc `String.fromCharCode(92)`.
- Mermaid: bảng lồng trong khung Word không lặp tiêu đề khi sang trang; sơ đồ nhiều nút dùng bố cục ELK;
  nhãn phải `htmlLabels:false` để xuất PNG.
- **Kiểm thử API không được đổi trạng thái bản ghi MẪU** (KH-DEMO-01/02, tồn đầu kỳ…): `test_schema.sql` (`npm run db:kiemthu`) so số với dữ liệu
  mẫu nguyên bản → chạy sau `npm test` sẽ hỏng oan. Ca nào cần dữ liệu thì tự tạo hàng hoá / kế hoạch riêng (mã `VT-QD02-…`, `TP-AD03`…).
- Gọi hàm SQL nhận **kiểu bảng** từ Sequelize: gửi một tham số JSON rồi `OPENJSON` vào biến kiểu bảng trong cùng câu lệnh (`services/mrpService.js`).
- **React: không khai báo component (vd `Overlay`, `SelectOrInput`) BÊN TRONG component khác** — mỗi lần render là component mới → gỡ và dựng lại
  cả cây con: ô nhập mất con trỏ, thử tự động bằng JS thì giá trị các ô sau không vào state. Khai báo ở cấp file.
- Thử giao diện khi khung xem trước bị thu nhỏ (viewport 0×0, cây trợ năng trống): điền bằng setter gốc
  `Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set` + sự kiện `input` / `change`; **tìm lại phần tử mỗi lần** (đừng giữ tham chiếu cũ).
- Script sửa file có dấu backtick / nháy lồng nhau: heredoc Bash dễ vỡ → ghi script bằng Write vào scratchpad rồi `node script.cjs`.

## 5. Dở dang & bước tiếp theo

### Phát hiện chưa xử lý
1. ⚠️ **3 lỗi có thật ở app THẬT `Xưởng GT`** (B3 mục "Khác biệt" #1–3) — kiểm lại 2026-10-26: **cả 3 vẫn còn**:
   - `routes/phieuDeNghiRoutes.js` chỉ có `protect`, 0 `authorizeRoles` → QA/QC gọi thẳng API **duyệt / hoàn tất phiếu (trừ kho thật)** được.
     Quyền đúng: tạo/sửa = ADMIN, THU_KHO, QUAN_DOC; duyệt/từ chối/hoàn tất = ADMIN, THU_KHO. (Đã có chip task "Add role checks to request-slip API routes".)
   - `validators/khsxValidators.js` cho `trangThai: 'DA_DUYET'` → Quản đốc **tự duyệt** kế hoạch của mình qua API.
   - `utils/dongBoQC.js` cộng cả phiếu QC nháp `CHO_KIEM_TRA` → lệnh có thể tự *Hoàn thành* khi QC chưa kết luận.
2. ~~Git chưa có commit~~ → đã commit theo từng mốc (mốc đầu `21a2019`; xem `git log`).
3. Thuyết minh: ký, scan, nộp, cập nhật Google Sheet lớp (việc của SV).
4. Hạn chế đã biết (ghi trong `DATABASE.md` mục 5): `phieuThamChieu`/`doiTac` của phiếu kho vẫn là chuỗi tự do
   → chưa trừ được phần đã xuất thực tế cho từng KH; float → DECIMAL khi migrate có thể lệch 0,0001 ở thẻ kho.

### Việc tiếp theo theo kế hoạch (thứ tự đề xuất)
1. **M1 – Dựng nền bản SQL** — ✅ code xong 26/10 (chi tiết + giải thích phản biện: `M1-nen-tang-du-an.md`):
   code Mongo → `backend/_mongo/`; `app.js`/`server.js`/`config/db.js`/lỗi tập trung/`utils/sinhMa.js`; Sequelize 6.37.8 + tedious 20.3.8;
   frontend 5175 → API 5002; `.claude/launch.json` có `backend-sql`, `frontend-sql`. SQL Server: chế độ đăng nhập hỗn hợp **đã bật**, TCP 1433.
   Login `smartfactory_app` đã tạo (SV chạy `npm run db:login`); `npm test` 19 đạt · 1 bỏ qua · 0 hỏng; commit `14baa7f`.
   Chạy thử trong Claude Code: preview `smartfactory-backend` / `smartfactory-frontend` (khai báo trong `Xưởng GT/.claude/launch.json`
   vì phiên mở từ thư mục đó — trình xem trước chỉ đọc launch.json của thư mục gốc phiên, `cwd` phải là đường dẫn tương đối nên dùng `npm --prefix`).
2. **MOD-1 Xác thực & Người dùng** — ✅ xong 26/10 (chi tiết + AC → ca kiểm thử + 10 câu phản biện: `M2-xac-thuc-phan-quyen.md`):
   8/8 API trên SQL, 28 ca mang mã AC (cả bộ **48/48**), API mới sửa tài khoản / đổi vai trò + form trên `UsersPage.jsx`.
   4 tài khoản demo `*@demo.local` trong `sample_data.sql` (mật khẩu demo ghi trong chú thích file). Sau khi thử trên giao diện,
   nạp lại dữ liệu mẫu: `powershell -File DATN/sql/chay-sql.ps1 -CSDL SmartFactory sample_data.sql`.
3. **MOD-2 Danh mục** — chia 2 phần (SV đã duyệt kế hoạch 28/10; chi tiết + 8 câu phản biện: `M3-ho-so-danh-muc-tai-lieu.md`):
   - **Phần A ✅ (28/10)** hàng hoá + import giá vốn CSV: 5/5 API, 20 ca (cả bộ **68/68**), bộ đọc CSV chuẩn `frontend/src/utils/docCSV.js`,
     chặn giá dạng "15.000", không đổi được mã hàng, xoá: BOM / còn tồn / có chứng từ (FK) đều chặn.
   - **Phần B ✅ (28/10)** kho, tổ, đối tác, cấu hình công ty, thông tin hệ thống: 15 ca (cả bộ **83/83**). Một hàm `taoDanhMuc()` sinh CRUD
     cho 3 danh mục; xoá khi đang dùng → nêu rõ dùng ở đâu + gợi ý *ngừng sử dụng*; đổi tên vẫn cho. `CatalogPage` có ô *Đang sử dụng*,
     modal chuyển sang `createPortal`. Thông tin hệ thống không lộ mật khẩu CSDL / `JWT_SECRET` (có ca kiểm thử).
   → **MOD-2 xong: 20/20 API.** Tổng tiến độ API (R14): 28/60.
4. **MOD-5 phần lõi** — ✅ xong 29/10 (chi tiết + 9 câu phản biện: `M6-tra-cuu-bao-cao-nhap-xuat.md`; SV duyệt 4 quyết định):
   - **S5** (schema v4): tách loại phiếu `KHAC` → `NHAP_KHAC` (PN) / `XUAT_KHAC` (PX) — bản gốc chọn "Nhập khác" mà máy trừ kho.
     `test_schema.sql` **38/38**; CSDL chính + kiểm thử đã dựng lại.
   - F5.0 `services/khoService.js → ghiBienDongKho()` (khoá `UPDLOCK, HOLDLOCK`) + `services/giaVon.js → tinhGiaVon()`;
     F5.1 `/api/phieunhapxuat` (quy đổi đơn vị mua máy chủ tự tính, ngày chứng từ cho lùi không cho tương lai, số lượng làm tròn 4 số lẻ).
     Model ở `models/NhapXuatTon.js` (alias `nguoiThucHien`, `hangHoa` → giao diện giữ hình dạng JSON cũ).
   - 22 ca (cả bộ **105/105**), có **ca đồng thời tất định** (bỏ khoá thì hỏng — đã thử) và ca **K4** trên toàn CSDL.
   - Câu báo thiếu tồn thống nhất: *"Hàng hoá [ma] ten không đủ tồn kho (Hiện có: X, Cần: Y)"* (đã sửa B3 TK-04 AC3, B5).
5. **MOD-3 BOM & Kế hoạch (MRP)** — ✅ xong 29/10 (chi tiết + AC → ca kiểm thử + 12 câu phản biện: `M4-vong-doi-thoi-han-phi.md`):
   - 10/10 API. Model `models/BomKeHoach.js` (6 model, alias `thanhPham`, `vatTu`, `danhSachVatTu`, `danhSachThanhPham`, `bangVatTuCanThiet`,
     `nguoiLap`, `nguoiDuyet` → giao diện chỉ đổi `_id` → `id`). `services/mrpService.js` **chỉ gọi** hàm SQL trong `bom_mrp.sql`;
     danh sách thành phẩm gửi xuống bằng một tham số JSON + `OPENJSON` (Sequelize không truyền được kiểu bảng).
   - BOM: tạo / thay thế (1 BOM / sản phẩm), gộp dòng trùng cùng hao hụt, **chặn vòng lặp lúc lưu**. Kế hoạch: máy chủ tự bóc tách **2 cấp** vào
     `KHSX_NhuCau`, Quản đốc gửi `DA_DUYET` → 403, máy trạng thái, *Hoàn thành* chỉ hệ thống đặt (MOD-4).
   - 27 ca (cả bộ **132/132**). Đã thử trên trình duyệt bằng Quản đốc + Quản trị; nạp lại dữ liệu mẫu.
   - Phát hiện khi thử giao diện: ô chọn tổ (hàng hoá, kế hoạch, phiếu kho) gửi **mã** tổ trong khi dữ liệu + phép đếm "đang dùng" theo **tên** (S4)
     → đã thống nhất gửi tên. Màn sửa kế hoạch gửi thêm `boQuaKeHoachId` (trước đó bản xem trước tự đếm chính nó là đã cam kết).
   - Bỏ nút *Nhập BOM từ CSV* (SRS 0.4). Tab *Tổng hợp vật tư* ẩn (mở rộng, làm sau). Sửa ví dụ US-QD-01 AC5 thành *"B → A → B"*.
   - Tiến độ API (R14): **41/61**.
6. **MOD-4 Sản xuất & QC (F4.1–F4.5)** — ✅ xong 29/10 (chi tiết + AC → ca kiểm thử + 12 câu phản biện: `M5-nhac-han-thong-bao.md`;
   SV duyệt 4 quyết định):
   - 9/9 API. Model `models/SanXuatQC.js` (lệnh + phiếu QC) + `models/PhieuDeNghi.js` (chỉ phần đầu phiếu, MOD-5 làm tiếp).
     `services/dongBoQC.js → dongBoKetQuaQC()` là nơi DUY NHẤT tính trạng thái lệnh (tiến độ lẫn QC gọi chung); khoá dòng lệnh đầu transaction.
   - 4 quyết định: phát lệnh từ kế hoạch → máy chủ lấy số theo kế hoạch · chỉ đặt tay *Hoàn thành* / *Huỷ*, hai trạng thái cuối · lệnh *Hoàn thành*
     thì khoá phiếu QC gắn nó · mặt hàng QC phải thuộc lệnh. Thêm ở MOD-3: không huỷ được kế hoạch khi còn lệnh chạy.
   - 36 ca (cả bộ **168/168**, `test_schema` 38/38). Ca đồng thời tất định: **bỏ khoá → SQL Server báo deadlock, B nhận 500** (đã thử).
   - Thử trên trình duyệt (Quản đốc + QA/QC), nạp lại dữ liệu mẫu. Phát hiện + sửa 2 lỗi giao diện gốc: `Overlay` khai báo trong component (form QC
     gõ là mất con trỏ / mất số) · form đơn gấp bấm *Thêm sản phẩm* là khoá. `PhieuDeNghiPage.SelectOrInput` cùng lỗi Overlay → sửa ở MOD-5.
   - Tiến độ API (R14): **50/61**.
7. **MOD-5 phiếu đề nghị (F5.2–F5.6)** — ✅ xong 29/10 (chi tiết + AC → ca kiểm thử + 8 câu phản biện: `M6-tra-cuu-bao-cao-nhap-xuat.md` mục 5;
   SV duyệt 3 quyết định):
   - 8/8 API (MOD-5 đủ 11/11). `models/PhieuDeNghi.js` + `PhieuDeNghiChiTiet`; `services/hanMucTraLai.js` (còn trả / còn bù / chờ QC / giá xuất gốc);
     `khoService.lapPhieuKhoHeThong()` — phiếu kho hệ thống sinh, F4.6 sẽ dùng lại.
   - 3 quyết định: lúc hoàn tất hạn mức **chỉ tính phiếu đã hoàn tất** (lúc lập tính cả phiếu chờ) · dòng hàng bắt buộc chọn danh mục · giá nhập cách ly
     tìm phiếu kho gốc theo **mã tham chiếu** (không có khoá ngoại — giới hạn đã ghi).
   - 26 ca (cả bộ **194/194**). Ca bấm *Hoàn tất* hai lần cùng lúc: **bỏ khoá → lần hai cũng hoàn tất (200), kho trừ hai lần** (đã thử).
   - Thử trên trình duyệt (Quản đốc, Thủ kho, QA/QC): xuất → trả lại vào cách ly → xuất bù → QC kiểm hàng xuất kho chọn được phiếu. Sửa lỗi giao diện gốc:
     `FormModal`/`DetailModal`/`PrintModal` dùng như component (form remount) · `SelectOrInput` chọn *Khác...* không hiện ô gõ · thực xuất chuyển sang
     lúc duyệt · hỏi lý do từ chối. Sửa `sample_data.sql` (dọn phiếu trả lại vi phạm `CK_PDN_traLaiBatBuoc`).
   - Tiến độ API (R14): **58/61**.
8. **MOD-4 F4.6 — QC xử lý hàng NVL trả lại** — ✅ xong 02/11 (chi tiết + AC → ca kiểm thử + 7 câu phản biện: `M5-nhac-han-thong-bao.md` mục 7;
   SV duyệt 2 quyết định: sửa ghi chú bằng `PUT` sẵn có khi số liệu giữ nguyên · NCC phải là đối tác loại NCC đang hoạt động):
   - Không thêm API. `QCPhieuKhoSinhRa`; `lapPhieuKhoHeThong()` thêm loại chuyển ô `GIAI_PHONG_CACH_LY` (mã `PCL`, mỗi dòng 2 dòng thẻ kho);
     mỗi hướng một phiếu kho, `phieuThamChieu` = mã PDTL; khoá phiếu PDTL khi lưu QC, khoá phiếu QC khi sửa.
   - 10 ca (cả bộ **204/204**). Ca hai phiếu QC cùng lúc: **bỏ khoá PDTL → phiếu B cũng lưu được (201), kết luận 16 m cho 8 m hàng** (đã thử).
   - Thử trên trình duyệt (QA/QC): chọn PDTL → kết luận 2 / 3 / 1 → sinh `PCL-0001`, 2 `PX`; cách ly về 0. Nạp lại dữ liệu mẫu.
   - R14 giữ **58/61** (F4.6 dùng lại API F4.4).
9. **MOD-6 Báo cáo** — ✅ xong 02/11 (chi tiết + AC → ca kiểm thử + 6 câu phản biện: `M6-tra-cuu-bao-cao-nhap-xuat.md` mục 6; SV duyệt 4 quyết định):
   - 3/3 API (`/api/tonkho`, `/lichsu`, `/baocao`) + `/api/dashboard` (làm thêm, ngoài 61). → **ĐỦ 61/61 API CỦA SRS.**
   - Quyết định: giữ tên trường giao diện (D4) · thẻ kho sắp theo **thứ tự ghi sổ** (Id), không theo ngày chứng từ (ghi lùi ngày làm đứt liên hoàn)
     · báo cáo NXT bỏ mã không có số liệu trong kỳ · làm luôn dashboard (trang chủ đang 404).
   - 10 ca (cả bộ **214/214**), có ca **K4**: báo cáo tới hôm nay = `TonKho.soLuong` của mọi mặt hàng (chạy sau cùng trên dữ liệu 14 bộ trước).
   - Giao diện: bỏ *Nhập CSV* tồn kho (SRS 0.4), cảnh báo theo tồn tối thiểu từng mã, khoảng ngày sai báo lỗi thay vì trắng trang.
10. **Trả lời Q1–Q3, S4 + làm S4 (khoá ngoại)** — ✅ xong 02/11 (chi tiết + 6 câu phản biện: `M3-ho-so-danh-muc-tai-lieu.md` mục 7):
   - SV trả lời: Q1 **không** · Q2 **không** (giữ mặc định) · Q3 **tổ trưởng được lập phiếu đề nghị** (Phần B — chưa làm) · S4 **khoá ngoại** (Phần A — làm).
   - `schema.sql` v5: `toSanXuatId` ở 5 bảng, `khoXuatId` / `khoNhapId` ở phiếu đề nghị, `CK_PDN_toBatBuoc`, `CK_PDN_khoNhap` → 44 FK · 48 CHECK; `test_schema` 43/43.
   - Backend: `utils/danhMucHopLe.js` (tổ / kho phải có + đang dùng; chứng từ cũ trỏ tổ đã ngừng vẫn sửa được); API nhận id, trả kèm tên.
     Giao diện: ô chọn gửi id, bỏ ô *Khác...* gõ tay ở phiếu đề nghị. 3 ca mới → cả bộ **217/217**. Thử trên trình duyệt (phiếu đề nghị, kế hoạch,
     lệnh, QC, hàng hoá) rồi nạp lại mẫu.
   - Lỗi lộ ra: include dùng chung object → 500 ở QC; `sample_data.sql` xoá tổ trước hàng hoá (FK chặn khi nạp lại) → `db:test` nay nạp mẫu 2 lần.
   - `gen-erd.mjs` đọc catalog bằng SqlClient (bỏ sqlcmd) → sinh lại ERD + từ điển dữ liệu, xuất lại ảnh ERD.
11. **Phần B — vai trò Tổ trưởng (Q3)** — ✅ xong 02–03/11 (chi tiết + 7 câu phản biện: `M2-xac-thuc-phan-quyen.md` mục 6):
   - SV chốt: tổ trưởng **không** báo tiến độ; menu chỉ *Tiến độ tổ* + *Phiếu đề nghị*.
   - `schema.sql` v6 (S6): `NguoiDung.toSanXuatId`, `CK_NguoiDung_toTruong` → 45 FK · 49 CHECK; `test_schema` 47/47. Demo `totruong@demo.local`.
   - Backend: `vanPhong` (4 vai trò văn phòng) thay `protect` trơn ở tồn kho / dashboard / BOM / đối tác / danh sách lệnh; phạm vi **tổ mình**
     kiểm theo dòng dữ liệu trong `phieuDeNghiController`; hàng hoá trả cho tổ trưởng không kèm giá vốn; API mới **F6.4**
     `GET /api/dashboard/tien-do-to` → **62/62 API**. 17 ca mới → **234/234**; đã thử đột biến (bỏ lọc tổ) → đúng 2 AC đỏ.
   - Giao diện: `TienDoToPage` (4 thẻ số, lệnh đang mở + thanh %, quá hạn, phiếu gần đây), form phiếu khoá bộ phận, Nhân sự chọn tổ.
   - Tài liệu: B2 (tác nhân), B3 (US-AD-01 AC5–6, US-TT-01…03 → 26 story / 124 AC), B5 (F1.3/1.4/1.6, F5.2/5.6, F6.4, S6), M0 (ma trận 5 cột,
     UC15, `uc-5-to-truong`), DATABASE v6, SRS build 0 lỗi / 0 cảnh báo.
12. **M8 — kiểm thử, hoàn thiện, triển khai** — ✅ xong 03/11 (chi tiết: `M8-kiem-thu-hoan-thien-trien-khai.md`):
   - Đo đủ K1–K7: API **302/302** (thêm 64 ca K7 + 4 ca bảo mật), AC **124/124**, CSDL **47/47**, K4 0 lệch (cả CSDL hiệu năng), K6 22/22, K7 0.
   - Sinh tự động: `M8-bang-ca-kiem-thu.md` (`npm run test:baocao`), `M8-do-hieu-nang.md` (`npm run test:hieunang`).
   - K7 đọc thẳng ma trận M0 4.1 (nay có mã P01–P26, thêm 9 dòng thiếu) — tài liệu và route không lệch được.
   - Phát hiện: supertest chạy chung tiến trình với backend qua vài nghìn request → node sập native `0xC0000409` trên Windows;
     backend chạy riêng chịu 8.000 request → script đo tự khởi động backend riêng.
   - Hoàn thiện: lint 91 → 73, `HUONG-DAN-CAI-DAT.md` + README gốc, `npm run db:demo`, `vite preview` cổng 5175; số cũ ở B1/B5/SRS/M1/DATABASE.
   - `npm audit fix` (không `--force`): backend 9 → 2, frontend 17 → 6 lỗ hổng; còn lại đều có lý do (M8 mục 2.2); kiểm thử + build + đo lại đều đạt.
   - Rà giao diện 4 luồng B4: `npm run chup:anh` → 37 ảnh `anh-giao-dien/` (Edge headless qua CDP, CSDL riêng — không phụ thuộc cửa sổ);
     tìm + sửa 4 lỗi giao diện test API không bắt được (3 lỗi CSS lớp `btn` / `btn-ghost` / `input-field`, menu Danh mục của Thủ kho → 403).
   - **Bổ sung 04/11 (SV yêu cầu sửa / xoá):** QC nháp / sửa / xoá nháp (US-QC-05), xoá phiếu đề nghị chờ duyệt, sửa lệnh chưa thực hiện,
     huỷ phiếu kho bằng **phiếu đảo** (US-AD-06, schema **v7** + `nang-cap-v7.sql`). Quy tắc huỷ phiếu nhập đổi khi viết test: chặn nếu
     *đã có phiếu xuất sau phiếu nhập* (điều kiện "tồn đủ" để lọt trường hợp méo giá vốn). → 333/333 · 140/140 AC · 52/52 · 66/66 API · 46 ảnh.
   - **Lỗi chập chờn kiểm thử (04/11) — đã sửa tận gốc:** `supertest` mở – đóng 1 kết nối TCP mỗi request, chung tiến trình với app →
     node.exe sập native `0xC0000409` khi có tải ghi (tái tạo 3/3). Helper giữ 1 kết nối keep-alive (`maxSockets: 1`) → 0/3, cả bộ nhanh hơn
     13 s. Đã loại giả thuyết `AUTO_CLOSE` và TLS bằng thí nghiệm (M8 mục 7.1). Reporter giờ giữ mã thoát + stderr để không mất dấu.
   - Phần mở rộng còn treo: tab *Tổng hợp vật tư* (`/api/khsx/tong-hop-vat-tu`, đang ẩn); script migrate (mục 13).
13. ✅ (04/11) **Chuyển dữ liệu thật Mongo → SQL, phần danh mục + BOM** (`DATN/chuyen-du-lieu/`, `npm run db:demo:that`, M8 mục 8) — đã gộp
    dòng BOM trùng cố ý. Tồn kho hiện tại đã chuyển 09/11 (phiếu tồn đầu kỳ `PN-0001`). Còn tuỳ chọn: lịch sử chứng từ / thẻ kho cũ.
14. **M7** (tuỳ chọn) AI: trợ lý tra cứu tồn kho / gợi ý đặt mua.
15. **M9** báo cáo theo mẫu M02 (đang chưa dựng khung chương), slide theo template
   trường, câu hỏi phản biện. Có thể viết báo cáo song song từ bây giờ (chương 1–2 dùng nội dung M0).
