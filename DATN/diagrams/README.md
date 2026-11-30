# Sơ đồ M0 — nguồn & cách xuất ảnh

Ảnh đã xuất (chèn vào báo cáo Word): **`out/*.png`** (độ phân giải ×2, nền trắng) và `out/*.svg` (vector).

| Nhóm | Nguồn | Ghi chú |
|---|---|---|
| ERD (`erd-*.mmd`) | **Sinh tự động** bởi `gen-erd.mjs` từ CSDL SQL Server | Đừng sửa tay — sửa `../sql/schema.sql`, chạy lại script |
| Từ điển dữ liệu (`../M0-tu-dien-du-lieu.md`) | Cũng do `gen-erd.mjs` sinh | Ý nghĩa cột: chú thích `--` trong schema.sql + bảng `Y_NGHIA` trong script |
| Sơ đồ hoạt động (`hd-*.mmd`) | Viết tay, cú pháp Mermaid flowchart | Màu ô theo người thực hiện (classDef cuối file) |
| Kiến trúc (`kt-kien-truc.mmd`) | Viết tay, Mermaid | |
| User flow Bước 4 (`uf-*.mmd`) | Viết tay, Mermaid flowchart | Oval = bắt đầu/kết thúc, thoi = quyết định; màu theo loại ô (xem `../B4-user-flow.md`) |
| Use-case (`uc-*`) | `usecase.js` — mảng `UC_SPECS` | Mermaid không có use-case → tự vẽ SVG theo ký hiệu UML |

## Xuất lại ảnh

```bash
# 1. (nếu đổi schema) sinh lại ERD + từ điển dữ liệu — cần SQL Server .\SQLEXPRESS, CSDL SmartFactory
node DATN/diagrams/gen-erd.mjs

# 2. chạy server xuất ảnh rồi mở http://localhost:5600 — trang tự vẽ & ghi toàn bộ vào out/
node DATN/diagrams/server.mjs
```
Trong Claude Code: preview server tên `diagrams` (`.claude/launch.json`). Trang hiện "Xong N sơ đồ" khi xong;
`out/_ket-qua.json` ghi kích thước / lỗi từng sơ đồ. Cần Internet (Mermaid + bố cục ELK tải từ jsDelivr).

## Sửa nhanh
- Xem trước 1 sơ đồ Mermaid: dán nội dung `.mmd` vào https://mermaid.live
- ERD tổng quát dùng bố cục **ELK** (danh sách `DUNG_ELK` trong `index.html`) vì dagre mặc định đi dây rối.
- Use-case nhiều tác nhân: `usecase.js` tự thử mọi thứ tự trong từng cột để ít đường cắt elip nhất,
  đường nào vẫn cắt thì bẻ gấp khúc luồn qua khe giữa các elip.
