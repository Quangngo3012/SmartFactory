# M8 — Đo hiệu năng (sinh tự động, chỉ số K6)

> Sinh bởi `backend/tests/hieuNang/doHieuNang.js` lúc **2026-11-03 07:43:56 (UTC)**. **Không sửa tay** — chạy lại:
> `cd backend && npm run test:hieunang` (tạo mới CSDL `QLSX_XuongGT_HieuNang_Test`, khoảng vài phút).

## 1. Môi trường đo

| Hạng mục | Giá trị |
|---|---|
| Máy | Intel(R) Core(TM) Ultra 5 228V · 8 luồng · RAM 32 GB · Windows_NT 10.0.26200 |
| CSDL | Express Edition (64-bit) 15.0.2000.5 — cùng máy với backend |
| Backend | Node v24.15.0, Express 5 + Sequelize, chạy tiến trình riêng (`node server.js`, cổng 5099); đo bằng `fetch` qua HTTP thật |
| Cách đo | Mỗi thao tác: 1 lần khởi động + 20 lần đo liên tiếp (ít hơn ở thao tác nặng, ghi ở cột *Lần*). Ngưỡng **so với p95** — 95% số lần đo phải nhanh hơn ngưỡng. |

## 2. Quy mô dữ liệu đã dựng

Toàn bộ sinh qua **chính API** của hệ thống (không chèn thẳng SQL) — tồn kho, thẻ kho, giá vốn bình quân, nhu cầu kế hoạch nhất quán như dùng thật.

| Đối tượng | Xưởng thật (B1, khảo sát 2026-08-24) | CSDL đo |
|---|---:|---:|
| Mã hàng hoá | 830 | 830 |
| Mã còn tồn *(gồm cả mã của dữ liệu mẫu)* | 480 | 490 |
| Định mức BOM (3 cấp: thành phẩm → cụm → phôi → vật tư) | — | 234 BOM / 1.254 dòng |
| Phiếu nhập – xuất kho | ~1.000 | 1.001 |
| Phiếu nhập mua / dòng hàng | 379 / 1.180 | 401 / 1.210 |
| Dòng thẻ kho | — | 2.410 |
| Phiếu đề nghị | ~1.000 (đã tới PDXB-0957) | 1.000 |
| Kế hoạch đang mở (chờ duyệt + đã duyệt) | 4 | 21 |

Thời gian sinh dữ liệu: 77.0 giây (hàng hoá 6.8 · BOM 22.0 · phiếu kho 23.7 · phiếu đề nghị 21.6 · kế hoạch 2.8).
→ Lưu một phiếu nhập – xuất trung bình **24 ms** (gồm kiểm tồn, giá vốn, thẻ kho trong transaction).

## 3. Kết quả

| # | Thao tác | Lần | Trung vị (ms) | p95 (ms) | Lớn nhất (ms) | Dữ liệu trả về (KB) | Ngưỡng | Kết quả |
|---:|---|---:|---:|---:|---:|---:|---:|---|
| 1 | Bóc tách 1 kế hoạch 5 thành phẩm — nổ tới NVL gốc (BOM 3 cấp, trừ cam kết 20 KH đang mở) | 20 | 42 | 44 | 44 | 26 | < 3.0 s | ✅ Đạt |
| 2 | Bóc tách 1 kế hoạch 5 thành phẩm — chỉ cấp 1 | 20 | 10 | 11 | 12 | 8 | < 3.0 s | ✅ Đạt |
| 3 | Bóc tách kế hoạch lớn 20 thành phẩm — nổ tới NVL gốc | 20 | 52 | 56 | 64 | 62 | < 3.0 s | ✅ Đạt |
| 4 | Bóc tách toàn bộ 80 thành phẩm cùng lúc — nổ tới NVL gốc *(trường hợp cực đoan)* | 5 | 93 | 93 | 93 | 97 | < 3.0 s | ✅ Đạt |
| 5 | Mở danh sách phiếu nhập – xuất (trang 1 / ~1.000 phiếu) | 20 | 6 | 10 | 13 | 19 | < 2.0 s | ✅ Đạt |
| 6 | Danh sách phiếu nhập – xuất: tìm từ khoá + lọc 3 tháng | 20 | 8 | 19 | 24 | 22 | < 2.0 s | ✅ Đạt |
| 7 | Danh sách phiếu nhập – xuất: trang cuối | 20 | 6 | 8 | 9 | 21 | < 2.0 s | ✅ Đạt |
| 8 | Toàn bộ phiếu nhập – xuất KHÔNG phân trang (~1.000 phiếu kèm dòng hàng) *(giao diện không gọi kiểu này)* | 5 | 101 | 134 | 134 | 971 | < 2.0 s | ✅ Đạt |
| 9 | Mở danh sách phiếu đề nghị (trang 1 / 1.000 phiếu) | 20 | 6 | 9 | 9 | 22 | < 2.0 s | ✅ Đạt |
| 10 | Danh sách phiếu đề nghị: tìm theo tên tổ + lọc chờ duyệt | 20 | 9 | 11 | 14 | 22 | < 2.0 s | ✅ Đạt |
| 11 | Danh sách phiếu đề nghị của tổ trưởng (lọc tổ mình) | 20 | 5 | 8 | 9 | 22 | < 2.0 s | ✅ Đạt |
| 12 | Báo cáo nhập – xuất – tồn 1 tháng | 20 | 10 | 12 | 16 | 91 | < 2.0 s | ✅ Đạt |
| 13 | Báo cáo nhập – xuất – tồn 12 tháng | 20 | 9 | 11 | 11 | 91 | < 2.0 s | ✅ Đạt |
| 14 | Tồn kho toàn bộ mặt hàng | 20 | 10 | 17 | 19 | 238 | < 2.0 s | ✅ Đạt |
| 15 | Thẻ kho 1 mặt hàng (cả năm) | 20 | 6 | 8 | 9 | 5 | < 2.0 s | ✅ Đạt |
| 16 | Danh sách hàng hoá đầy đủ (830 mã, ô chọn) | 20 | 31 | 48 | 48 | 263 | < 2.0 s | ✅ Đạt |
| 17 | Danh sách hàng hoá có tìm kiếm + phân trang | 20 | 7 | 9 | 9 | 6 | < 2.0 s | ✅ Đạt |
| 18 | Trang chủ (dashboard) | 20 | 6 | 7 | 8 | 1 | < 2.0 s | ✅ Đạt |
| 19 | Tiến độ tổ (tổ trưởng) | 20 | 5 | 9 | 9 | 1 | < 2.0 s | ✅ Đạt |
| 20 | Danh sách kế hoạch sản xuất | 20 | 68 | 92 | 98 | 200 | < 2.0 s | ✅ Đạt |
| 21 | Lưu phiếu nhập mua 3 dòng (tính lại giá vốn bình quân, ghi thẻ kho) | 20 | 21 | 24 | 28 | 1 | < 2.0 s | ✅ Đạt |
| 22 | Lưu kế hoạch 5 thành phẩm (bóc tách cả hai cấp + lưu nhu cầu) | 10 | 104 | 131 | 131 | 10 | < 3.0 s | ✅ Đạt |

**K6:** bóc tách 1 kế hoạch p95 = **44 ms** (ngưỡng 3.000 ms) · mở danh sách khi có ~1.000 phiếu p95 = **10 ms** (ngưỡng 2.000 ms) → **đạt**.
Toàn bộ: 22/22 thao tác dưới ngưỡng.

**K4 trên CSDL này** (sau khi sinh dữ liệu và đo): 490 mã có dòng tồn kho — **0 mã** lệch giữa tồn kho và dòng thẻ kho cuối, **0 mã** tồn âm.
