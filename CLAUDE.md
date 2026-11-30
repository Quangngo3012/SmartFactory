# CLAUDE.md — SmartFactory · Bản đồ án tốt nghiệp (MongoDB → SQL Server)

> ⚠️ **ĐÂY LÀ BẢN ĐỒ ÁN** (`D:\2. MYDATA\QLSX\SmartFactory\`), copy ngày 06/10/2026 từ app đang chạy thật ở `D:\2. MYDATA\QLSX\Xưởng GT\`.
> - **KHÔNG kết nối MongoDB Atlas của xưởng** từ thư mục này (`backend/.env` cố ý không copy).
> - **Bắt đầu phiên mới:** đọc `DATN/TONG-KET-PHIEN.md` + `DATN/TASKS.md`.
> - `backend/` là **bản SQL Server mới** (M1 nền xong: `app.js`, `config/db.js`, lỗi tập trung, `npm test`), gắn dần từng module theo
>   `DATN/SRS.md`. Code Mongoose gốc nằm ở `backend/_mongo/` + mô tả `docs/CLAUDE-ban-goc-mongodb.md` — chỉ để tham khảo.
> - Chạy: `npm run dev` trong `backend` (cổng 5002) và `frontend` (cổng 5175) — hoặc cấu hình `backend-sql` / `frontend-sql` trong `.claude/launch.json`.

## Tài liệu đồ án (`DATN/`)

| File | Nội dung |
|---|---|
| `SRS.md` | **Đặc tả yêu cầu** — gộp tự động B1–B5 (`node DATN/srs/build-srs.mjs`, không sửa tay) |
| `SYSTEM-PROMPT.md` | Vai trò, tech stack, schema cố định — **nạp ngay dưới đây** |
| `B1`…`B5-*.md` | Nguồn của SRS: ý tưởng, actor, user story + AC, user flow, module I-P-O |
| `sql/` | `schema.sql` v4 (24 bảng), `bom_mrp.sql`, `sample_data.sql`, `test_schema.sql` (38 ca) |
| `M0`…`M9-*.md`, `DATABASE.md`, `diagrams/` | Các chương báo cáo, thiết kế CSDL, sơ đồ (xuất ảnh: `diagrams/README.md`) |

@DATN/SYSTEM-PROMPT.md
