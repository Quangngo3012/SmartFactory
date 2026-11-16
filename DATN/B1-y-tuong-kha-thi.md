# Bước 1 — Định hình ý tưởng & đánh giá tính khả thi

> Theo khung *"6 bước triển khai dự án phần mềm"* của GVHD. Nội dung khớp thuyết minh M03 đã nộp
> (`M03_Thuyết minh đề tài_QLSX Gia Thái.docx`), bổ sung **chỉ số định lượng** và **đánh giá khả thi 3 góc**.

## 1. Bốn thành tố của ý tưởng

### 1.1 Mô tả ý tưởng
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

### 1.2 Mục tiêu chung
Số hoá toàn bộ quy trình **kế hoạch → sản xuất → kiểm tra chất lượng → kho** trên **một nguồn dữ liệu duy nhất**,
có ràng buộc toàn vẹn ở cơ sở dữ liệu, để số liệu sản xuất và kho luôn khớp nhau và truy vết được tới từng phiếu.

### 1.3 Mục tiêu chi tiết
1. Khảo sát, phân tích quy trình thực tế; đặc tả bằng **User Story + tiêu chí chấp nhận** (Bước 3).
2. Thiết kế **CSDL quan hệ chuẩn hoá trên SQL Server**: khoá ngoại, ràng buộc CHECK, giao dịch (transaction).
3. Cài đặt 2 thuật toán nghiệp vụ cốt lõi:
   - **Bóc tách nhu cầu vật tư (MRP)** theo BOM đa cấp, có hao hụt, theo **tồn khả dụng** (tồn − đã cam kết);
   - **Giá vốn bình quân gia quyền liên hoàn** cho mọi biến động kho.
4. Khép kín vòng **lệnh sản xuất ↔ nghiệm thu QC**, và vòng **hàng lỗi trả lại → cách ly → QC → xuất bù**.
5. Phân quyền **4 vai trò** kiểm ở **backend** (không chỉ ẩn menu).

### 1.4 Kết quả mong đợi (đo được)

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

## 2. Đánh giá tính khả thi

### 2.1 Khả thi kỹ thuật — ✅ Cao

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

### 2.2 Khả thi thời gian — ⚠️ Vừa đủ, phải ưu tiên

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

### 2.3 Khả thi nguồn lực — ✅ Đủ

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

## 3. Kết luận
Đề tài **khả thi**: kỹ thuật đã được kiểm chứng một phần (schema + thuật toán chạy được), chi phí bằng 0,
có người dùng thật. Rủi ro chính là **thời gian cho một người** → xử lý bằng thứ tự ưu tiên rõ ràng ở mục 2.2.
