# Bước 2 — Tác nhân (Actor) & Hành vi (Behavior)

> Theo khung *"6 bước triển khai dự án phần mềm"* của GVHD. Phân quyền lấy từ **code thật** (`backend/routes/*.js`),
> chi tiết từng API ở `M0-phan-tich-thiet-ke.md` mục 4.1. Mỗi hành vi ở đây là nguồn của một hoặc nhiều User Story ở Bước 3.

## 1. Bảng Actor – Behavior

| STT | Actor | Loại | Hành vi chính | Story |
|:-:|---|---|---|---|
| 1 | **Quản trị hệ thống** (`ADMIN`) | Primary | Tạo tài khoản, gán vai trò, khoá / mở khoá tài khoản · **Duyệt / huỷ kế hoạch sản xuất** · Thêm / sửa / xoá hàng hoá, **import giá vốn** từ CSV · Khai báo kho, tổ sản xuất, thông tin công ty · *Được làm mọi việc của 3 vai trò còn lại* | US-AD-01…05 |
| 2 | **Quản đốc** (`QUAN_DOC`) | Primary | Khai báo **định mức BOM** đa cấp · **Bóc tách** nhu cầu vật tư · Lập, sửa, **gửi duyệt** kế hoạch · **Phát lệnh** sản xuất · Cập nhật **tiến độ** · Lập phiếu đề nghị **xuất NVL** / **trả lại** NVL lỗi | US-QD-01…06 |
| 3 | **Thủ kho** (`THU_KHO`) | Primary | Lập phiếu **nhập mua** (bắt buộc đơn giá) và **xuất kho** · **Duyệt / từ chối / hoàn tất** phiếu đề nghị · Nhận hàng trả lại vào **khu cách ly**, **xuất bù** · Quản lý đối tác · In phiếu A4 | US-TK-01…05 |
| 4 | **Nhân viên QA/QC** (`QA_QC`) | Primary | Kiểm **đầu vào** (toàn bộ / xác suất) · Kiểm **hàng xuất kho** cho sản xuất · **Nghiệm thu lệnh** sản xuất (đạt / sửa lại / huỷ) · **Xử lý hàng trả lại** (đạt / sửa lại / trả NCC / huỷ) | US-QC-01…04 |
| — | *Mọi vai trò* | Primary | Đăng nhập, đổi mật khẩu · Xem tồn kho, thẻ kho, báo cáo nhập – xuất – tồn | US-CH-01…03 |
| 5 | **Cơ sở dữ liệu SQL Server** | Secondary System | Tự chặn dữ liệu sai bằng **44 khoá ngoại + 48 ràng buộc CHECK** (tồn không âm, tồn sau = tồn trước ± số lượng, phiếu QC gắn lệnh phải là đầu ra…) · **Huỷ toàn bộ** (rollback) khi một bước trong giao dịch kho thất bại | (ràng buộc trong mọi story ghi kho) |
| 6 | **Dịch vụ AI** *(chỉ khi làm M7)* | Secondary System | Nhận câu hỏi tra cứu tồn kho / gợi ý đặt mua, trả lời dựa trên dữ liệu hệ thống cung cấp | — (ngoài phạm vi chính) |

**Về tác nhân hệ thống (Secondary):** hệ thống **không phụ thuộc dịch vụ bên thứ ba** nào — không gửi SMS / email OTP
(tài khoản do Quản trị cấp, không tự đăng ký), không cổng thanh toán, không OCR. SQL Server được liệt kê là tác nhân
hệ thống vì nó **chủ động từ chối** dữ liệu sai bằng ràng buộc riêng, độc lập với backend — lớp bảo vệ thứ hai.

## 2. Người liên quan không trực tiếp dùng hệ thống (Offstage)

Không phải Actor (không đăng nhập), nhưng dữ liệu của họ đi qua hệ thống — cần biết để không bỏ sót luồng:

| Người liên quan | Liên quan thế nào | Ai nhập thay |
|---|---|---|
| **Tổ sản xuất / tổ trưởng** | Nhận lệnh, làm hàng, phát hiện NVL lỗi | Quản đốc nhập tiến độ, lập phiếu trả lại *(câu hỏi mở 3 ở Bước 3: có cần tài khoản riêng?)* |
| **Nhà cung cấp** | Bán NVL, nhận lại hàng lỗi | Thủ kho (phiếu nhập mua), QC (chọn NCC khi trả hàng) |
| **Kế toán** | Cung cấp đơn giá để khởi tạo giá vốn | Quản trị import file CSV |
| **Ban giám đốc** | Xem báo cáo, giá trị tồn kho | Quản trị / Thủ kho xuất báo cáo |

## 3. Phân định quyền: việc gì bắt buộc phải là Quản trị?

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
| Lập BOM, kế hoạch, phát lệnh, tiến độ | Quản đốc, Quản trị | Nghiệp vụ của người điều hành sản xuất |
| Xem tồn kho, báo cáo, danh mục | Mọi vai trò | Chỉ đọc |

> Quyền được kiểm ở **backend** cho mọi API (sai vai trò → 403), giao diện chỉ ẩn menu cho gọn —
> ẩn menu **không** phải là bảo mật. Đây là tiêu chí K7 ở Bước 1.
