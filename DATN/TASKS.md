# TASKS — Danh sách công việc (checklist)

> Đánh dấu `[x]` khi hoàn thành. Nhóm theo module.

## Thủ tục
- [x] Thuyết minh đề tài theo mẫu M03 (`M03_Thuyết minh đề tài_QLSX Gia Thái.docx`) — xong theo PDF của SV (GVHD Nguyễn Minh Phúc); còn ký, scan, cập nhật Google Sheet của lớp

## Khung 6 bước của GVHD (`6 bước triển khai dự án phần mềm.pdf`) — làm xong 1–5 rồi mới code
- [x] B1 — Ý tưởng 4 thành tố + 7 chỉ số đo được (K1–K7) + khả thi 3 góc (`B1-y-tuong-kha-thi.md`)
- [x] B2 — Bảng Actor – Behavior, Primary / Secondary, phân định quyền Admin (`B2-actor-behavior.md`)
- [x] B3 — User Stories + AC Given-When-Then (`B3-user-stories.md`) — 23 story / 107 AC, chờ GVHD duyệt
  - [x] Dùng chung 3 · Quản trị 5 · Quản đốc 6 · Thủ kho 5 · QA/QC 4
  - [ ] Hỏi xưởng / GVHD 4 câu hỏi mở cuối file
- [x] B4 — User Flow 4 sơ đồ: đăng nhập, phiên làm việc, lập kế hoạch & bóc tách, nghiệm thu QC (`B4-user-flow.md`, `diagrams/out/uf-*.png`)
- [x] B5 — 6 module / 32 chức năng I-P-O + ma trận truy vết + 4 thay đổi CSDL S1–S4 (`B5-module-ipo.md`); sau Q3: 33 chức năng (F6.4), S5–S6
- [ ] B6 — Vibe Coding có kiểm soát
  - [x] Khâu 2 (2026-10-26): gộp B1–B5 → `SRS.md`, sinh tự động bằng `srs/build-srs.mjs` + rà soát 13 tiêu chí (0 lỗi, 0 cảnh báo);
        10 xung đột đã xử lý (SRS Phần 0 mục 0.4), quyết định kỹ thuật D1–D11 (mục 0.3)
  - [x] Khâu 3 (2026-10-26): `SYSTEM-PROMPT.md` — vai trò, tech stack, schema cố định; `CLAUDE.md` nạp tự động
        (bản mô tả MongoDB cũ chuyển sang `docs/CLAUDE-ban-goc-mongodb.md`)
  - [x] Khâu 4 (xong 02/11 — **đủ 61/61 API**, 214/214 ca kiểm thử; sau S4: **217/217**; sau vai trò Tổ trưởng: **62/62 API, 234/234**): code từng module theo SRS mục 0.6 (CSDL → API → UI), đối chiếu AC — M1 ✅, MOD-1 ✅ (26/10), MOD-2 ✅ (28/10), MOD-5 lõi ✅ (29/10), MOD-3 ✅ (29/10), MOD-4 F4.1–F4.5 ✅ (29/10), MOD-5 phiếu đề nghị ✅ (29/10), MOD-4 F4.6 ✅ (02/11), MOD-6 ✅ (02/11)
  - [x] Hỏi xưởng / GVHD Q1–Q3 + S4 — đã trả lời 02/11 (SRS mục 0.5): Q1 không · Q2 không · Q3 tổ trưởng được lập phiếu đề nghị · S4 khoá ngoại
  - [x] Q3 — vai trò **Tổ trưởng** (02/11, schema v6): lập / theo dõi phiếu đề nghị **tổ mình**, trang **Tiến độ tổ** (F6.4, API mới), không báo tiến độ;
        US-TT-01…03 (26 story / 124 AC), `vanPhong` cho API "mọi vai trò xem", 17 ca mới — M2 mục 6
  - [ ] Q4 (thiếu thời gian thì giữ gì) — chưa có trả lời, giữ mặc định

## Nền tảng / chuyển SQL
- [x] Chốt hệ CSDL: **SQL Server** (máy dev: SQL Server 2019 Express `.\SQLEXPRESS`, CSDL `SmartFactory`)
- [x] Viết `schema.sql` v2 — 23 bảng, 37 FK, 45 CHECK, đối chiếu đủ model (2026-10-05)
- [x] Bóc tách BOM / MRP bằng CTE đệ quy (`sql/bom_mrp.sql`)
- [x] Dữ liệu mẫu + 26 ca kiểm thử ràng buộc, 26/26 đạt (`sql/sample_data.sql`, `sql/test_schema.sql`)
- [x] Schema v3 (2026-10-18): S1 SEQUENCE sinh mã, S2 đơn giá phiếu đề nghị, S3 `fn_VongLapBOM` — 36/36 test đạt
- [x] S4 (schema v5, 02/11): kho / tổ sản xuất chuyển từ chuỗi tên sang **khoá ngoại** — 44 FK · 48 CHECK · `test_schema` 43/43 · cả bộ 217/217; ERD + từ điển dữ liệu sinh lại (`gen-erd.mjs` bỏ phụ thuộc sqlcmd) — M3 mục 7
- [x] S6 (schema v6, 02/11): `NguoiDung.toSanXuatId` + `CK_NguoiDung_toTruong` — 45 FK · 49 CHECK · `test_schema` 47/47 · cả bộ 234/234; use case tổ trưởng `uc-5`
- [x] Vẽ ERD → xuất ảnh (sinh tự động từ CSDL: `diagrams/gen-erd.mjs`) + từ điển dữ liệu
- [x] Tách thư mục đồ án riêng có git: `D:\2. MYDATA\QLSX\SmartFactory\` (2026-10-06)
- [x] Cài Sequelize 6.37.8 + tedious 20.3.8, `config/db.js` (cổng 5002 / 5175, TCP 1433) — 26/10
- [x] Login SQL `smartfactory_app` + `backend/.env` (SV chạy `npm run db:login`, 26/10) — `npm test` 19 đạt · 1 bỏ qua · 0 hỏng; backend chạy thật cổng 5002
- [ ] Định nghĩa model ↔ bảng + association — làm theo từng module (đã có: `NguoiDung`), tự đối chiếu schema trong `tests/nen.test.js`
- [x] Chuyển dữ liệu thật Mongo → SQL, phần **danh mục + BOM** (SV chọn 04/11, thay CSDL demo): `DATN/chuyen-du-lieu/` — đọc Mongo
      → snapshot (không lên git) → `npm run db:demo:that`; 828 mã · 160 BOM · 1.328 dòng; đối chiếu bóc tách 320/320 lệch 0 (M8 mục 8)
- [x] Chuyển **tồn kho hiện tại** (SV chọn 09/11): 755 dòng, 480 mã còn tồn, một phiếu tồn đầu kỳ `PN-0001`; đối chiếu từng mã lệch 0 (M8 mục 8)
- [x] Chứng từ demo trên nền dữ liệu thật (16/11): `tao-chung-tu-demo.mjs` qua API, tự chạy sau `db:demo:that` — 5 KH, 4 lệnh, 6 QC,
      7 phiếu đề nghị, phiếu kho đủ loại; mọi trang có dữ liệu (M8 mục 8)
- [x] Import Excel hàng hoá + BOM, kiểm kê / sửa / xoá tồn kho (SV yêu cầu 16/11): F2.6, F3.6, F5.8 · US-AD-07, QD-07, TK-06 · P28 —
      353/353 test, 155 AC, 69 API, SRS 0 lỗi (M8 mục 9). Tiến độ tổ: thêm dữ liệu Tổ Composite vào kịch bản demo
- [ ] (Tuỳ chọn) chuyển lịch sử chứng từ / thẻ kho cũ

## M0 — Phân tích & thiết kế
- [x] Sơ đồ use-case tổng quát + theo tác nhân (5 sơ đồ) + ma trận phân quyền
- [x] ERD / mô hình quan hệ (tổng quát + 4 phân hệ)
- [x] Sơ đồ luồng nghiệp vụ chính — 5 sơ đồ hoạt động HĐ1–HĐ5
- [x] Sơ đồ kiến trúc hệ thống
- [x] Đặc tả use-case quan trọng: UC01, UC07, UC10, UC13 (`M0-phan-tich-thiet-ke.md`)

## M1 — Nền tảng dự án (chi tiết: `M1-nen-tang-du-an.md`)
- [x] Cấu trúc thư mục backend/frontend — code Mongo gốc chuyển vào `backend/_mongo/`; `app.js` + `server.js`
- [x] Kết nối SQL + biến môi trường (`.env.example`, `npm run db:login`) — 14 ca có kết nối: 13 đạt, 1 bỏ qua (đối chiếu model, chạy từ MOD-1)
- [x] Seed dữ liệu mẫu — `npm run db:test` tạo lại `SmartFactory_Test` từ `sql/*.sql`; 36/36 ca ràng buộc qua `chay-sql.ps1`
- [x] Xử lý lỗi tập trung, logging — `errorMiddleware.js` + `tests/loi.test.js` 6/6

## M2 — Xác thực & phân quyền (SRS MOD-1 — chi tiết: `M2-xac-thuc-phan-quyen.md`) ✅ 26/10
- [x] Đăng nhập JWT + băm mật khẩu bcrypt (chống dò email, giới hạn 100 lần / 15 phút)
- [x] Middleware phân quyền theo vai trò (`protect` đọc lại tài khoản mỗi request, `admin`, `authorizeRoles`)
- [x] Đổi mật khẩu, khoá/mở tài khoản, xoá (chặn khi đã có chứng từ) + API mới sửa tài khoản / đổi vai trò
- [x] 28 ca kiểm thử mang mã AC — cả bộ 48/48; giao diện Đăng nhập + Nhân sự chạy với API mới
- [x] 4 tài khoản demo trong `sample_data.sql` (mật khẩu demo ghi trong chú thích file)

## M3 — Danh mục (SRS MOD-2 — chi tiết: `M3-ho-so-danh-muc-tai-lieu.md`) ✅ 28/10 — 20/20 API, cả bộ 83/83
- [x] CRUD Hàng hoá (+ import giá vốn) — phần A ✅ 28/10: 5/5 API, 20 ca kiểm thử (cả bộ 68/68), bộ đọc CSV chuẩn RFC 4180
- [x] CRUD Đối tác, Kho, Tổ sản xuất — phần B ✅: xoá khi đang dùng → nêu rõ dùng ở đâu, gợi ý ngừng sử dụng; 15 ca kiểm thử
- [x] Cấu hình công ty (header phiếu in) + thông tin hệ thống (không lộ mật khẩu CSDL)

## M4 — BOM & Kế hoạch sản xuất (SRS MOD-3 — chi tiết: `M4-vong-doi-thoi-han-phi.md`) ✅ 29/10 — 27 ca kiểm thử, cả bộ 132/132
- [x] Định mức BOM đa cấp — lưu = tạo mới hoặc thay thế (1 BOM / sản phẩm), gộp dòng trùng, **chặn vòng lặp ngay lúc lưu** (`fn_VongLapBOM`)
- [x] Bóc tách nhu cầu vật tư — gọi thẳng hàm SQL CTE đệ quy (`services/mrpService.js`), làm tròn một lần, cảnh báo BOM cũ có vòng lặp
- [x] Tồn khả dụng = tồn − đã cam kết, cộng **cùng cấp** từ `KHSX_NhuCau` (máy chủ tự bóc tách cả hai cấp khi lưu)
- [x] Kế hoạch: lập → gửi duyệt → duyệt / huỷ (chỉ Quản trị, theo sơ đồ trạng thái); mã không trùng sau khi xoá
- [ ] Tab tổng hợp nhu cầu toàn xưởng (`tong-hop-vat-tu`) — mở rộng, làm sau nếu còn thời gian (tab đang ẩn)

## M5 — Lệnh sản xuất & QC (SRS MOD-4 — chi tiết: `M5-nhac-han-thong-bao.md`) ✅ F4.1–F4.5 29/10 — 36 ca kiểm thử, cả bộ 168/168
- [x] Phát lệnh (từ kế hoạch: máy chủ lấy số theo kế hoạch; đơn gấp), cập nhật tiến độ (âm / vượt yêu cầu → báo lỗi, không cắt âm thầm)
- [x] Phiếu QC đầu vào / xuất kho / đầu ra — chỉ phiếu đã kết luận mới cộng vào lệnh; mặt hàng phải thuộc lệnh
- [x] Vòng nghiệm thu: CHO_QC → HOAN_THANH khi đạt + huỷ ≥ đã làm; lệnh xong → kế hoạch xong (Q1); khoá lệnh khi ghi (bỏ khoá → deadlock, đã thử)
- [x] F4.6 QC xử lý hàng NVL trả lại — đạt về tồn thường (PCL) / trả NCC / huỷ / sửa lại, ghi kho rồi khoá phiếu; 10 ca, cả bộ 204/204 ✅ 02/11

## M6 — Kho, Nhập–Xuất & Báo cáo (SRS MOD-5 + MOD-6 — chi tiết: `M6-tra-cuu-bao-cao-nhap-xuat.md`)
- [x] Phiếu nhập/xuất + transaction cập nhật TonKho/TheKho — F5.0 điểm ghi kho duy nhất (khoá UPDLOCK + HOLDLOCK, kiểm thử tất định), F5.1 ✅ 29/10
- [x] Giá vốn bình quân gia quyền liên hoàn — `services/giaVon.js`, đúng số AC; S5 tách NHAP_KHAC / XUAT_KHAC (schema v4, 38/38)
- [x] Tồn cách ly — hàng trả lại vào ô cách ly theo giá lúc xuất gốc, không pha bình quân (F5.5) ✅ 29/10
- [x] Phiếu đề nghị (xuất / nhập / điều chuyển / bán / trả lại / xuất bù) — F5.2–F5.6, 26 ca kiểm thử, cả bộ 194/194 ✅ 29/10
- [x] Báo cáo NXT theo kỳ, thẻ kho, tồn kho (F6.1–F6.3) + Dashboard — 10 ca (có K4 trên toàn CSDL), cả bộ 214/214 ✅ 02/11

## M7 — AI (tuỳ chọn)
- [ ] Chọn 1 tính năng khả thi (chatbot tra cứu / gợi ý đặt mua / dự báo tồn)

## M8 — Kiểm thử & triển khai (chi tiết: `M8-kiem-thu-hoan-thien-trien-khai.md`)
- [x] Đo đủ K1–K7 của B1 (03/11): API **302/302** · AC **124/124** · CSDL **47/47** · K4 0 mã lệch · K6 22/22 dưới ngưỡng · K7 0 route lệch
- [x] Bảng ca kiểm thử **sinh tự động** từ lần chạy thật: `npm run test:baocao` → `M8-bang-ca-kiem-thu.md` (reporter JSON + `chay-sql.ps1 -XuatJson`)
- [x] K7: `k7.maTranPhanQuyen.test.js` đọc thẳng bảng M0 4.1 (mã P01–P26) × mọi route của app — M0 bổ sung 9 dòng còn thiếu
- [x] K6: `npm run test:hieunang` — CSDL riêng, dữ liệu cỡ thật sinh qua API, backend chạy tiến trình riêng → `M8-do-hieu-nang.md`
- [x] Rà bảo mật + `baoMat.test.js` (chèn SQL, token giả, Helmet); kiểm thử đột biến 2 lần (K7, chèn SQL)
- [x] Hoàn thiện: lint 91 → 73 lỗi (sửa 18 lỗi ảnh hưởng người dùng), `npm audit` đã đánh giá từng gói
- [x] `npm audit fix` (không --force, 03/11): backend 9 → 2, frontend 17 → 6 (còn lại: `uuid` đòi hạ Sequelize 3.x; `minimatch` trong eslint chưa có bản vá) — chạy lại 302/302 · 124/124 · 47/47 · build · đo hiệu năng
- [x] Đóng gói + hướng dẫn cài đặt: `HUONG-DAN-CAI-DAT.md`, README gốc, `npm run db:demo`, `vite preview` cổng 5175
- [x] Rà giao diện theo 4 luồng B4 + chụp ảnh (03/11): `npm run chup:anh` → **37 ảnh** `DATN/anh-giao-dien/` + `README.md` (Edge headless qua CDP, CSDL riêng `SmartFactory_Anh_Test`, 0 lỗi console)
- [x] Sửa 4 lỗi giao diện tìm ra khi rà (thừa hưởng bản gốc): `.btn` không nền → nút xám mặc định; `.btn-ghost` chỉ khai báo trong 4 trang; `.input-field` không khai báo (21 ô); menu Danh mục của Thủ kho dẫn tới 403 (mở route + ẩn tab Tổ / nút xoá)

## Bổ sung sửa / xoá chứng từ (04/11 — SV yêu cầu khi dùng thử bằng Quản trị; chi tiết: M8 mục 7)
- [x] A · US-QC-05: lưu nháp / sửa / xoá phiếu QC nháp — `DELETE /api/qaqc/:id`, giao diện Lưu nháp + Sửa + Xoá
- [x] B · US-QD-06 AC7–AC9: xoá phiếu đề nghị chờ duyệt (người lập hoặc Quản trị) — `DELETE /api/phieudenghi/:id`
- [x] C · US-QD-04 AC5–AC7: sửa lệnh chưa thực hiện — `PUT /api/lenhsx/:id`, form Phát lệnh chế độ sửa
- [x] D · US-AD-06: huỷ phiếu kho lập sai bằng phiếu đảo — `POST /api/phieunhapxuat/:id/huy`, **schema v7** (+ `nang-cap-v7.sql`), F5.7, M0 P27
- [x] Tài liệu: B3 28 story / 140 AC, B5 34 chức năng + S7, M0, DATABASE, ERD + từ điển dữ liệu, SRS 0 lỗi / 0 cảnh báo (66/66 API)
- [x] Kiểm thử 333/333 · AC 140/140 · CSDL 52/52 · đột biến 2 lần (phiếu đảo) · hiệu năng 22/22 · ảnh 38–46 qua giao diện thật
- [x] Lỗi chập chờn `baoMat.test.js` → tìm ra nguyên nhân bằng 10 thí nghiệm (M8 mục 7.1): `supertest` mở – đóng kết nối TCP mỗi request,
      chung tiến trình với app → node.exe sập native. Sửa `tests/helpers/api.js` giữ 1 kết nối: tái tạo 3/3 sập → 0/3; cả bộ 65 s (cũ 78 s);
      reporter giữ mã thoát + stderr, `test:baocao` cất bản hỏng vào `kiem-thu/lan-hong/`
- [x] SV chốt (04/11): **giữ phân quyền cố định theo vai trò**, không làm màn hình tick quyền tuỳ chỉnh — ghi ở M0 4.1, câu phản biện 11 (M8)
- [x] Tắt `AUTO_CLOSE` (SV đồng ý 04/11): 4 CSDL đồ án + `chay-sql.ps1 -TaoLai` tự tắt cho CSDL tạo mới — CSDL thôi tự đóng / mở
      (193–237 → 0 lần trong 300 lượt kết nối); 333/333 (M8 mục 7.1)

## M9 — Báo cáo & bảo vệ
- [ ] Viết thuyết minh (theo M0–M8)
- [ ] Làm slide
- [ ] Chuẩn bị câu hỏi phản biện + đáp án
