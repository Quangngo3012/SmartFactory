# OVERVIEW — Tổng quan đề tài

## 1. Tên đề tài
**Xây dựng hệ thống quản lý sản xuất và kho cho xưởng cơ khí/may (Công Ty TNHH Gia Thái).**

## 2. Đặt vấn đề (hiện trạng)
Xưởng GT hiện quản lý sản xuất – vật tư – kho chủ yếu bằng **Excel thủ công** và giấy tờ:
- Định mức nguyên vật liệu (BOM) rời rạc, khó tính nhu cầu khi chạy nhiều đơn cùng lúc.
- Tồn kho không realtime, dễ "hứa" cùng một lượng vật tư cho nhiều kế hoạch.
- Không tách được hàng lỗi trả lại khỏi hàng tốt; không truy vết được phiếu.
- Không tính được giá vốn/giá thành do thiếu đơn giá mua.
- Nghiệm thu QC tách rời lệnh sản xuất → lệnh "tự hoàn thành" dù QC chưa đạt.

## 3. Mục tiêu
Xây dựng phần mềm web quản lý tập trung, giải quyết:
1. **Danh mục** hàng hoá, đối tác, kho, tổ sản xuất.
2. **Định mức BOM đa cấp** + **bóc tách nhu cầu vật tư (MRP)** theo tồn khả dụng.
3. **Kế hoạch → Lệnh sản xuất → QC → nhập kho** thành một luồng khép kín.
4. **Quản lý kho** nhập/xuất, thẻ kho, **giá vốn bình quân gia quyền liên hoàn**, **tồn cách ly** cho hàng lỗi.
5. **Phiếu đề nghị** xuất/nhập/điều chuyển/trả lại thay flow Excel.
6. **Báo cáo** nhập–xuất–tồn, dashboard KPI.

## 4. Phạm vi
- **Trong phạm vi:** các nghiệp vụ ở mục 3, phân quyền 4 vai trò, in phiếu A4.
- **Ngoài phạm vi (hướng phát triển):** chấm công theo giờ, tích hợp kế toán tài chính đầy đủ, mobile app.

## 5. Đối tượng sử dụng (Actor)
| Vai trò | Mô tả |
|---|---|
| ADMIN | Quản trị toàn hệ thống, cấu hình, người dùng |
| THU_KHO | Thủ kho: nhập/xuất, phiếu đề nghị, tồn kho |
| QUAN_DOC | Quản đốc: kế hoạch, lệnh sản xuất, BOM |
| QA_QC | Kiểm tra chất lượng đầu vào/đầu ra |

## 6. Điểm nổi bật (giá trị học thuật)
- **Chuẩn hoá quan hệ** dữ liệu sản xuất phức tạp (BOM đa cấp → bảng con + khoá ngoại).
- **Thuật toán MRP**: bóc tách BOM đệ quy, tồn khả dụng = tồn − đã cam kết.
- **Kế toán kho**: bình quân gia quyền liên hoàn, tồn cách ly.
- **Giao dịch (transaction)** đảm bảo toàn vẹn tồn kho.
