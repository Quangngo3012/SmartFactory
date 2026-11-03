# M8 — Đo hiệu năng (sinh tự động, chỉ số K6)

> Sinh bởi `backend/tests/hieuNang/doHieuNang.js` lúc **2026-11-03 10:14:22 (UTC)**. **Không sửa tay** — chạy lại:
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

Thời gian sinh dữ liệu: 160.5 giây (hàng hoá 14.5 · BOM 37.8 · phiếu kho 59.6 · phiếu đề nghị 45.0 · kế hoạch 3.6).
→ Lưu một phiếu nhập – xuất trung bình **60 ms** (gồm kiểm tồn, giá vốn, thẻ kho trong transaction).

## 3. Kết quả

| # | Thao tác | Lần | Trung vị (ms) | p95 (ms) | Lớn nhất (ms) | Dữ liệu trả về (KB) | Ngưỡng | Kết quả |
|---:|---|---:|---:|---:|---:|---:|---:|---|
| 1 | Bóc tách 1 kế hoạch 5 thành phẩm — nổ tới NVL gốc (BOM 3 cấp, trừ cam kết 20 KH đang mở) | 20 | 50 | 65 | 73 | 26 | < 3.0 s | ✅ Đạt |
| 2 | Bóc tách 1 kế hoạch 5 thành phẩm — chỉ cấp 1 | 20 | 16 | 17 | 17 | 8 | < 3.0 s | ✅ Đạt |
| 3 | Bóc tách kế hoạch lớn 20 thành phẩm — nổ tới NVL gốc | 20 | 55 | 93 | 110 | 62 | < 3.0 s | ✅ Đạt |
| 4 | Bóc tách toàn bộ 80 thành phẩm cùng lúc — nổ tới NVL gốc *(trường hợp cực đoan)* | 5 | 108 | 219 | 219 | 97 | < 3.0 s | ✅ Đạt |
| 5 | Mở danh sách phiếu nhập – xuất (trang 1 / ~1.000 phiếu) | 20 | 12 | 15 | 15 | 19 | < 2.0 s | ✅ Đạt |
| 6 | Danh sách phiếu nhập – xuất: tìm từ khoá + lọc 3 tháng | 20 | 13 | 19 | 29 | 22 | < 2.0 s | ✅ Đạt |
| 7 | Danh sách phiếu nhập – xuất: trang cuối | 20 | 12 | 13 | 13 | 21 | < 2.0 s | ✅ Đạt |
| 8 | Toàn bộ phiếu nhập – xuất KHÔNG phân trang (~1.000 phiếu kèm dòng hàng) *(giao diện không gọi kiểu này)* | 5 | 167 | 203 | 203 | 971 | < 2.0 s | ✅ Đạt |
| 9 | Mở danh sách phiếu đề nghị (trang 1 / 1.000 phiếu) | 20 | 13 | 18 | 49 | 22 | < 2.0 s | ✅ Đạt |
| 10 | Danh sách phiếu đề nghị: tìm theo tên tổ + lọc chờ duyệt | 20 | 17 | 20 | 22 | 22 | < 2.0 s | ✅ Đạt |
| 11 | Danh sách phiếu đề nghị của tổ trưởng (lọc tổ mình) | 20 | 12 | 14 | 14 | 22 | < 2.0 s | ✅ Đạt |
| 12 | Báo cáo nhập – xuất – tồn 1 tháng | 20 | 18 | 33 | 38 | 91 | < 2.0 s | ✅ Đạt |
| 13 | Báo cáo nhập – xuất – tồn 12 tháng | 20 | 16 | 141 | 147 | 91 | < 2.0 s | ✅ Đạt |
| 14 | Tồn kho toàn bộ mặt hàng | 20 | 16 | 26 | 34 | 238 | < 2.0 s | ✅ Đạt |
| 15 | Thẻ kho 1 mặt hàng (cả năm) | 20 | 11 | 17 | 21 | 5 | < 2.0 s | ✅ Đạt |
| 16 | Danh sách hàng hoá đầy đủ (830 mã, ô chọn) | 20 | 39 | 62 | 74 | 263 | < 2.0 s | ✅ Đạt |
| 17 | Danh sách hàng hoá có tìm kiếm + phân trang | 20 | 10 | 11 | 14 | 6 | < 2.0 s | ✅ Đạt |
| 18 | Trang chủ (dashboard) | 20 | 17 | 18 | 18 | 1 | < 2.0 s | ✅ Đạt |
| 19 | Tiến độ tổ (tổ trưởng) | 20 | 16 | 16 | 20 | 1 | < 2.0 s | ✅ Đạt |
| 20 | Danh sách kế hoạch sản xuất | 20 | 117 | 174 | 343 | 200 | < 2.0 s | ✅ Đạt |
| 21 | Lưu phiếu nhập mua 3 dòng (tính lại giá vốn bình quân, ghi thẻ kho) | 20 | 38 | 231 | 234 | 1 | < 2.0 s | ✅ Đạt |
| 22 | Lưu kế hoạch 5 thành phẩm (bóc tách cả hai cấp + lưu nhu cầu) | 10 | 317 | 505 | 505 | 10 | < 3.0 s | ✅ Đạt |

**K6:** bóc tách 1 kế hoạch p95 = **65 ms** (ngưỡng 3.000 ms) · mở danh sách khi có ~1.000 phiếu p95 = **15 ms** (ngưỡng 2.000 ms) → **đạt**.
Toàn bộ: 22/22 thao tác dưới ngưỡng.

**K4 trên CSDL này** (sau khi sinh dữ liệu và đo): 490 mã có dòng tồn kho — **0 mã** lệch giữa tồn kho và dòng thẻ kho cuối, **0 mã** tồn âm.
