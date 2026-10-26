# M9 — Báo cáo & Bảo vệ

## Mục tiêu module
Tổng hợp thành quyển thuyết minh + slide + chuẩn bị phản biện.

## 1. Cấu trúc quyển báo cáo (ánh xạ M0–M8)
```
Mở đầu: Lời cảm ơn, Mục lục, Danh mục hình/bảng, Danh mục viết tắt
Chương 1. Tổng quan               ← OVERVIEW (đặt vấn đề, mục tiêu, phạm vi)
Chương 2. Cơ sở lý thuyết & công nghệ ← TECH_STACK
Chương 3. Phân tích & thiết kế hệ thống ← M0 + DATABASE (use-case, ERD, luồng, kiến trúc)
Chương 4. Xây dựng chức năng       ← M1–M7 (mỗi module 1 mục, kèm ảnh)
Chương 5. Kiểm thử & triển khai    ← M8
Kết luận & hướng phát triển
Tài liệu tham khảo, Phụ lục
```

## 2. Slide bảo vệ (~15–20 slide)
- Giới thiệu → bài toán/hiện trạng → mục tiêu → công nghệ → ERD → 3–4 chức năng nổi bật (demo) → điểm nhấn thuật toán (BOM/giá vốn) → kết quả → hướng phát triển.

## 3. Chuẩn bị phản biện (rất quan trọng)
Tự trả lời được các câu hay hỏi:
- Vì sao chọn SQL thay vì NoSQL? Ưu/nhược?
- Giải thích bình quân gia quyền liên hoàn bằng ví dụ số.
- Tồn khả dụng khác tồn vật lý thế nào? Vì sao cần?
- Vì sao thao tác kho phải dùng transaction? Nếu không thì sao?
- BOM đa cấp bóc tách thế nào? (recursive CTE)
- Vì sao lệnh SX không tự hoàn thành mà chờ QC?
- Phân quyền được kiểm ở đâu (client hay server)? An toàn không?
- JWT là gì, lưu ở đâu, hết hạn xử lý sao?

> 💡 Mình có thể tạo file riêng **"Bộ câu hỏi phản biện + đáp án chi tiết"** khi bạn cần.

## 4. Checklist nộp
- [ ] Quyển báo cáo (bản in + PDF)
- [ ] Slide
- [ ] Mã nguồn + hướng dẫn cài đặt
- [ ] CSDL (schema + dữ liệu demo)
- [ ] Video demo (nếu trường yêu cầu)
