# M7 — Ứng dụng AI (tuỳ chọn — điểm cộng đồ án)

> Module này **không bắt buộc** nhưng là điểm cộng lớn khi bảo vệ. Chọn **1** tính năng khả thi, làm gọn nhưng chạy được.

## Gợi ý tính năng (chọn 1)
| Tính năng | Mô tả | Độ khó |
|---|---|---|
| **Trợ lý tra cứu (chatbot)** | Hỏi bằng tiếng Việt: "tồn kho vật tư X còn bao nhiêu?", "kế hoạch nào đang thiếu vật tư?" → gọi API nội bộ trả lời | ⭐⭐ |
| **Gợi ý đặt mua** | Từ tổng hợp nhu cầu vật tư + tồn khả dụng → đề xuất danh sách & số lượng cần mua | ⭐⭐ |
| **Dự báo tồn/nhu cầu** | Dựa lịch sử nhập–xuất (TheKho) dự báo mức tiêu thụ kỳ tới (hồi quy đơn giản / trung bình trượt) | ⭐⭐⭐ |

## Hướng triển khai (nếu chọn chatbot)
- Frontend: ô chat.
- Backend: nhận câu hỏi → (a) gọi mô hình ngôn ngữ để hiểu ý định + trích tham số, hoặc (b) so khớp mẫu câu → ánh xạ sang truy vấn SQL/API sẵn có → trả kết quả.
- Nhấn mạnh: AI chỉ **diễn giải câu hỏi**, dữ liệu vẫn lấy từ CSDL (đảm bảo chính xác).

## Lưu ý học thuật
- Mô tả rõ **giới hạn** của AI (không bịa số liệu, chỉ đọc từ DB).
- Nếu dùng API bên thứ ba: nêu rõ, xử lý khoá API an toàn.

## Nội dung cho báo cáo
- [ ] Mô tả bài toán AI đã chọn + lý do
- [ ] Sơ đồ luồng xử lý câu hỏi → truy vấn → trả lời
- [ ] Đánh giá kết quả + hạn chế
